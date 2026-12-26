/** The bans of the admin: an IP, a pattern of IPs or a country. */
import _ from 'lodash';

import type { BanDocument } from '../models/ban.ts';

import { BanModel } from '../models/ban.ts';
import { cacheRead } from '../utils/cache.ts';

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
