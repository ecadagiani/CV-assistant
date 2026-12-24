import _ from 'lodash';
import { isIP } from 'node:net';

import type { BanDocument } from '../models/ban.ts';

import { IPDATA_API_KEY } from '../config.ts';
import { BanModel } from '../models/ban.ts';
import { logError, logInfo } from '../utils/logger.ts';

/** Where an IP address is, as far as a broker knows. */
export type IpData = {
  city: null | string | undefined;
  /** An ISO 3166-1 alpha-2 code, or a name when ip.guide knows no code. */
  country: null | string | undefined;
  region: null | string | undefined;
};

/** The fields read in the answers: each broker sends its own, and nothing checks them. */
/* eslint-disable @typescript-eslint/naming-convention -- the names of the brokers */
type BrokerAnswer = {
  city?: string;
  country?: string;
  country_code?: string;
  error?: unknown;
  location?: { city?: string; country?: string };
  network?: { autonomous_system?: { country?: string } };
  reason?: string;
  region?: string;
};
/* eslint-enable @typescript-eslint/naming-convention */

type Broker = {
  getUrl: (ip: string) => string;
  name: string;
  readLocation: (answer: BrokerAnswer) => IpData;
};

const BROKERS: Broker[] = [
  {
    getUrl: (ip) => `https://ipapi.co/${ip}/json/`,
    name: 'ipapi',
    readLocation: ({ city, country, region }) => ({ city, country, region }),
  },
  {
    getUrl: (ip) => `https://ip.guide/${ip}`,
    name: 'ip.guide',
    readLocation: ({ location, network }) => ({
      city: location?.city,
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty country falls back too
      country: network?.autonomous_system?.country || location?.country,
      region: null,
    }),
  },
  {
    getUrl: (ip) => `https://ipinfo.io/${ip}/json`,
    name: 'ipinfo',
    readLocation: ({ city, country, region }) => ({ city, country, region }),
  },
  {
    getUrl: (ip) => `https://api.ipdata.co/${ip}?api-key=${IPDATA_API_KEY ?? ''}`,
    name: 'ipdata',
    readLocation: ({ city, country_code: country, region }) => ({ city, country, region }),
  },
];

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
  { getUrl, name, readLocation }: Broker,
  ip: string,
  timeoutMs: number,
): Promise<IpData | null> {
  logInfo({}, `Fetching IP data from ${name}`);
  try {
    const response = await fetch(getUrl(ip), { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
    const answer = (await response.json()) as BrokerAnswer;
    if (answer.error) throw new Error(answer.reason);
    return readLocation(answer);
  } catch (error) {
    // `cause` says why a "fetch failed". Only as text: the URL of the request holds the API key of ipdata
    const reason = (error as Error).cause ?? error;
    logError({}, `Fetching IP data from ${name} - ip=${ip}`, String(reason));
    return null;
  }
}

const BAN_CACHE_MS = 30_000;
let cachedBans: { expiresAt: number; read: Promise<BanDocument[]> } | undefined;

/** The bans still in force, read at most once every 30 seconds: every message checks them. */
function getActiveBans(): Promise<BanDocument[]> {
  if (cachedBans && Date.now() < cachedBans.expiresAt) return cachedBans.read;

  // $not keeps the bans without an end, which $gt would leave out
  const read = BanModel.find({ active: true, expiresAt: { $not: { $lte: Date.now() } } }).exec();
  // the read itself, not its result: one that started before clearBanCache() is never stored after it
  const cached = { expiresAt: Date.now() + BAN_CACHE_MS, read };
  cachedBans = cached;
  // a failed read is not kept: the next check reads again
  read.catch(() => {
    if (cachedBans === cached) cachedBans = undefined;
  });
  return read;
}

/** Makes the next check read the database: to call after each write of a ban. */
export function clearBanCache(): void {
  cachedBans = undefined;
}

export async function isIpBanned(ip: string | undefined): Promise<boolean> {
  const bans = await getActiveBans();
  return bans.some(({ type, value }) => {
    if (type === 'IP') return value === ip;
    // eslint-disable-next-line security/detect-non-literal-regexp -- typed by the admin in the back-office
    return type === 'IP_REGEX' && new RegExp(value).test(String(ip));
  });
}

/** An unknown country is never banned. */
export async function isCountryBanned(countryCode: null | string | undefined): Promise<boolean> {
  if (!countryCode) return false;
  const bans = await getActiveBans();
  return bans.some(({ type, value }) => type === 'COUNTRY' && _.toLower(value) === _.toLower(countryCode));
}
