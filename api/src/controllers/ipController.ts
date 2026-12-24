import _ from 'lodash';
import { isIP } from 'node:net';
import { z } from 'zod';

import type { BanDocument } from '../models/ban.ts';

import { IPDATA_API_KEY } from '../config.ts';
import { BanModel } from '../models/ban.ts';
import { cacheRead } from '../utils/cache.ts';
import { logError, logInfo } from '../utils/logger.ts';

/** Where an IP address is, as far as a broker knows. */
export type IpData = {
  city: null | string;
  /** An ISO 3166-1 alpha-2 code, or a name when ip.guide knows no code. */
  country: null | string;
  region: null | string;
};

type Broker = {
  /** Reads the location in the answer: each broker writes it in its own way. */
  answerSchema: z.ZodType<IpData>;
  getUrl: (ip: string) => string;
  name: string;
};

/** A place that a broker leaves out, or sends as something else than a text, is unknown. */
const place = z.string().nullable().catch(null);
const locationSchema = z.object({ city: place, country: place, region: place });

/* eslint-disable @typescript-eslint/naming-convention -- the names of the brokers */
const BROKERS: Broker[] = [
  {
    answerSchema: locationSchema,
    getUrl: (ip) => `https://ipapi.co/${ip}/json/`,
    name: 'ipapi',
  },
  {
    answerSchema: z
      .object({
        location: z.object({ city: place, country: place }).optional(),
        network: z.object({ autonomous_system: z.object({ country: place }).optional() }).optional(),
      })
      .transform(({ location, network }) => ({
        city: location?.city ?? null,
        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty country falls back too
        country: network?.autonomous_system?.country || (location?.country ?? null),
        region: null,
      })),
    getUrl: (ip) => `https://ip.guide/${ip}`,
    name: 'ip.guide',
  },
  {
    answerSchema: locationSchema,
    getUrl: (ip) => `https://ipinfo.io/${ip}/json`,
    name: 'ipinfo',
  },
  {
    answerSchema: z
      .object({ city: place, country_code: place, region: place })
      .transform(({ city, country_code: country, region }) => ({ city, country, region })),
    getUrl: (ip) => `https://api.ipdata.co/${ip}?api-key=${IPDATA_API_KEY ?? ''}`,
    name: 'ipdata',
  },
];
/* eslint-enable @typescript-eslint/naming-convention */

/** Some brokers answer 200 with an error in place of the location. */
const failureSchema = z.object({ error: z.unknown().optional(), reason: z.string().optional() });

/** The longest wait for one broker, from the connection to the end of its answer. */
const BROKER_TIMEOUT_MS = 2000;
/** The longest wait for all the brokers together: the first page load of a visitor waits for them. */
const SEARCH_TIMEOUT_MS = 4000;

/** Asks the brokers one after the other, in a random order that spares their free quotas, until one answers. */
export async function getIpData(ip: string | undefined): Promise<IpData> {
  if (ip === undefined || isIP(ip) === 0) throw new Error('Invalid IP address');

  const searchEnd = Date.now() + SEARCH_TIMEOUT_MS;
  for (const broker of _.shuffle(BROKERS)) {
    const timeLeft = searchEnd - Date.now();
    if (timeLeft <= 0) break;
    const ipData = await askBroker(broker, ip, Math.min(BROKER_TIMEOUT_MS, timeLeft));
    if (ipData) return ipData;
  }
  return { city: null, country: null, region: null };
}

/** Gives null when the broker fails, refuses or takes too long. */
async function askBroker(
  { answerSchema, getUrl, name }: Broker,
  ip: string,
  timeoutMs: number,
): Promise<IpData | null> {
  logInfo({}, `Fetching IP data from ${name}`);
  try {
    const response = await fetch(getUrl(ip), { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
    const answer: unknown = await response.json();
    const { error, reason } = failureSchema.parse(answer);
    if (error) throw new Error(reason);
    return answerSchema.parse(answer);
  } catch (error) {
    // `cause` says why a "fetch failed". Only as text: the URL of the request holds the API key of ipdata
    const reason = (error as Error).cause ?? error;
    logError({}, `Fetching IP data from ${name} - ip=${ip}`, String(reason));
    return null;
  }
}

/** The bans still in force. Every message checks them. */
const activeBans = cacheRead(readActiveBans, 30_000);

/** Makes the next check read the database. To call after each write of a ban. */
export const clearBanCache = activeBans.clear;

function readActiveBans(): Promise<BanDocument[]> {
  // $not keeps the bans without an end, which $gt would leave out
  return BanModel.find({ active: true, expiresAt: { $not: { $lte: Date.now() } } }).exec();
}

export async function isIpBanned(ip: string | undefined): Promise<boolean> {
  const bans = await activeBans.get();
  return bans.some(({ type, value }) => {
    if (type === 'IP') return value === ip;
    // eslint-disable-next-line security/detect-non-literal-regexp -- typed by the admin in the back-office
    return type === 'IP_REGEX' && new RegExp(value).test(String(ip));
  });
}

/** An unknown country is never banned. */
export async function isCountryBanned(countryCode: null | string | undefined): Promise<boolean> {
  if (!countryCode) return false;
  const bans = await activeBans.get();
  return bans.some(({ type, value }) => type === 'COUNTRY' && _.toLower(value) === _.toLower(countryCode));
}
