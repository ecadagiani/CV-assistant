import axios from 'axios';
import _ from 'lodash';
import net from 'net';

import { IPDATA_API_KEY } from '../../config/index.ts';
import BanModel from '../../models/ban/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';

/** Where an IP address is, as far as a broker knows. */
export interface IpData {
  city: null | string | undefined;
  /** The ISO 3166-1 alpha-2 code of the country. */
  country: null | string | undefined;
  region: null | string | undefined;
}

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

interface IpDataBroker {
  brockerName: string;
  dataExtractor: (data: BrokerAnswer) => IpData;
  urlConstructor: (ip: string) => string;
}

function fetchIpDataGeneric({ brockerName, dataExtractor, urlConstructor }: IpDataBroker) {
  return async (ip: string): Promise<IpData | null> => {
    try {
      const { data } = await axios.get<BrokerAnswer>(urlConstructor(ip));
      if (data?.error) throw new Error(data.reason);
      return dataExtractor(data);
    } catch (err) {
      // an Error of axios or the one thrown above; anything else logs undefined, as before the types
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
 * @returns The country, region and city of the IP, each null when no broker answered.
 * @throws {Error} If the IP address is invalid.
 */
export async function getIpData(ip: string | undefined): Promise<IpData> {
  if (ip === undefined || net.isIP(ip) === 0) throw new Error('Invalid IP address');

  // Shuffle the IP data brokers to avoid always hitting the same one, and call them until one returns data
  let ipData: IpData | null = null;
  for (const broker of _.shuffle(ipDataBrokers)) {
    void logInfo({}, `Fetching IP data from ${broker.brockerName}`);
    ipData = await fetchIpDataGeneric(broker)(ip);
    if (ipData) break;
  }

  if (ipData) return ipData;
  return {
    city: null,
    country: null,
    region: null,
  };
}

/**
 * Checks if an IP address is banned.
 * @param ip - The IP address to check.
 * @returns A boolean indicating if the IP address is banned.
 */
export const isIpBanned = async (ip: string | undefined): Promise<boolean> => {
  // Fetch all active bans and cache for 30 seconds
  const activeBans = await BanModel.find({ active: true }).cache(30).exec();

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

  // Fetch all active bans and cache for 30 seconds
  const activeBans = await BanModel.find({ active: true }).cache(30).exec();

  // Check if country matches any ban
  const isBanned = activeBans.some(
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a ban written outside Mongoose may have no value
    (ban) => ban.type === 'COUNTRY' && (ban.value ?? '').toLowerCase() === countryCode.toLowerCase(),
  );

  return isBanned;
};
