import axios from 'axios';
import _ from 'lodash';
import net from 'net';

import type { BanDocument } from '../../models/ban/index.ts';

import { IPDATA_API_KEY } from '../../config/index.ts';
import BanModel from '../../models/ban/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';
import { withTimeout } from '../../utils/promise/index.ts';

/** Where an IP address is, as far as a broker knows. */
export type IpData = {
  city: null | string | undefined;
  /** The ISO 3166-1 alpha-2 code of the country. */
  country: null | string | undefined;
  region: null | string | undefined;
};

/** The fields read in the body a broker answers with. Each broker has its own, and nothing checks them. */
/* eslint-disable @typescript-eslint/naming-convention -- the names of the brokers */
type BrokerAnswer =
  | {
      city?: string | undefined;
      country?: string | undefined;
      country_code?: string | undefined;
      error?: unknown;
      location?: { city?: string | undefined; country?: string | undefined };
      network?: { autonomous_system?: { country?: string | undefined } };
      reason?: string | undefined;
      region?: string | undefined;
    }
  | null
  | undefined;
/* eslint-enable @typescript-eslint/naming-convention */

type IpDataBroker = {
  brockerName: string;
  dataExtractor: (data: BrokerAnswer) => IpData;
  urlConstructor: (ip: string) => string;
};

/** The longest wait for one broker, from the connection to the end of its answer. */
const BROKER_TIMEOUT_MS = 2000;
/** The longest wait for all the brokers together: the first page load of a visitor waits for them. */
const SEARCH_TIMEOUT_MS = 4000;

function fetchIpDataGeneric({ brockerName, dataExtractor, urlConstructor }: IpDataBroker) {
  return async (ip: string, timeoutMs: number): Promise<IpData | null> => {
    const abortController = new AbortController();
    try {
      // not the `timeout` of axios, which stops counting once the headers of the answer are received
      const { data } = await withTimeout(
        axios.get<BrokerAnswer>(urlConstructor(ip), { signal: abortController.signal }),
        timeoutMs,
      );
      if (data?.error) throw new Error(data.reason);
      return dataExtractor(data);
    } catch (err) {
      abortController.abort(); // closes the connection to a broker that timed out
      // an Error of axios, of withTimeout or the one thrown above; anything else logs undefined, as before the types.
      // Never log it whole: the one of axios holds the URL, with the API key of ipdata
      const { code, message, name } = err as Partial<{ code: unknown } & Error>;
      void logError({}, `Fetching IP data from ${brockerName} - ip=${ip}`, name, message, code);
    }
    return null;
  };
}

// use local version https://www.npmjs.com/package/ip2location-nodejs
const ipDataBrokers: IpDataBroker[] = [
  {
    brockerName: 'ipapi',
    dataExtractor: (data) => ({
      city: data?.city,
      country: data?.country,
      region: data?.region,
    }),
    urlConstructor: (ip) => `https://ipapi.co/${ip}/json/`,
  },
  {
    brockerName: 'ip.guide',
    dataExtractor: (data) => ({
      city: data?.location?.city,
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty country falls back too
      country: data?.network?.autonomous_system?.country || data?.location?.country,
      region: null,
    }),
    urlConstructor: (ip) => `https://ip.guide/${ip}`,
  },
  {
    brockerName: 'ipinfo',
    dataExtractor: (data) => ({
      city: data?.city,
      country: data?.country,
      region: data?.region,
    }),
    urlConstructor: (ip) => `http://ipinfo.io/${ip}/json`,
  },
  {
    brockerName: 'ipdata',
    dataExtractor: (data) => ({
      city: data?.city,
      country: data?.country_code,
      region: data?.region,
    }),
    urlConstructor: (ip) => `https://api.ipdata.co/${ip}?api-key=${IPDATA_API_KEY ?? ''}`,
  },
];

/**
 * Retrieves IP data for a given IP address.
 * @param ip - The IP address to retrieve data for.
 * @returns The country, region and city of the IP, each null when no broker answered in time.
 * @throws {Error} If the IP address is invalid.
 */
export async function getIpData(ip: string | undefined): Promise<IpData> {
  if (ip === undefined || net.isIP(ip) === 0) throw new Error('Invalid IP address');

  // Shuffle the IP data brokers to avoid always hitting the same one, and call them until one returns data
  let ipData: IpData | null = null;
  const searchEnd = Date.now() + SEARCH_TIMEOUT_MS;
  for (const broker of _.shuffle(ipDataBrokers)) {
    const timeLeft = searchEnd - Date.now();
    if (timeLeft <= 0) break;
    void logInfo({}, `Fetching IP data from ${broker.brockerName}`);
    ipData = await fetchIpDataGeneric(broker)(ip, Math.min(BROKER_TIMEOUT_MS, timeLeft));
    if (ipData) break;
  }

  if (ipData) return ipData;
  return {
    city: null,
    country: null,
    region: null,
  };
}

const BAN_CACHE_MS = 30_000;
let cachedBans: { bans: Promise<BanDocument[]>; expiresAt: number } | undefined;

/**
 * The active bans, read from the database at most once every 30 seconds: every message checks them.
 * The cache holds the read itself, so a read started before clearBanCache() is never stored after it.
 */
function getActiveBans(): Promise<BanDocument[]> {
  if (!cachedBans || cachedBans.expiresAt <= Date.now()) {
    const read = { bans: BanModel.find({ active: true }).exec(), expiresAt: Date.now() + BAN_CACHE_MS };
    cachedBans = read;
    // a failed read is not kept: the next check reads again
    read.bans.catch(() => {
      if (cachedBans === read) cachedBans = undefined;
    });
  }
  return cachedBans.bans;
}

/** Forgets the cached bans, so the next check reads the database: the admin calls it after each write of a ban. */
export function clearBanCache(): void {
  cachedBans = undefined;
}

/**
 * Checks if an IP address is banned.
 * @param ip - The IP address to check.
 * @returns A boolean indicating if the IP address is banned.
 */
export const isIpBanned = async (ip: string | undefined): Promise<boolean> => {
  const activeBans = await getActiveBans();

  // Check if IP matches any ban
  const isBanned = activeBans.some((ban) => {
    if (ban.type === 'IP') {
      return ban.value === ip;
    }
    if (ban.type === 'IP_REGEX') {
      // eslint-disable-next-line security/detect-non-literal-regexp -- pattern typed by the admin in the back-office
      const regex = new RegExp(ban.value);
      return regex.test(String(ip));
    }
    // We're not checking for country bans as per the request
    return false;
  });

  return isBanned;
};

/**
 * Checks if a country is banned.
 * @param countryCode - The country code to check.
 * @returns A boolean indicating if the country is banned.
 */
export const isCountryBanned = async (countryCode: null | string | undefined): Promise<boolean> => {
  if (!countryCode || typeof countryCode !== 'string') return false;

  const activeBans = await getActiveBans();

  // Check if country matches any ban
  const isBanned = activeBans.some(
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a ban written outside Mongoose may have no value
    (ban) => ban.type === 'COUNTRY' && (ban.value ?? '').toLowerCase() === countryCode.toLowerCase(),
  );

  return isBanned;
};
