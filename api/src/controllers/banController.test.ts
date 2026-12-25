import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BanModel } from '../models/ban.ts';
import { clearBanCache, isCountryBanned, isIpBanned } from './banController.ts';

beforeEach(() => {
  clearBanCache();
});

describe('isIpBanned', () => {
  it.each([
    [true, 'a ban of this IP', { type: 'IP', value: '203.0.113.7' }],
    [false, 'a ban of another IP', { type: 'IP', value: '203.0.113.8' }],
    [true, 'a pattern that matches', { type: 'IP_REGEX', value: '^203\\.0\\.113\\.' }],
    [false, 'a pattern that does not match', { type: 'IP_REGEX', value: '^198\\.' }],
    [false, 'a ban of a country', { type: 'COUNTRY', value: '203.0.113.7' }],
  ])('should give %s for %s', async (expected, _case, ban) => {
    vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([ban]) } as never);

    const isBanned = await isIpBanned('203.0.113.7');

    expect(isBanned).toBe(expected);
  });

  it('should ask only for the bans that have not expired', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    const find = vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([]) } as never);

    await isIpBanned('203.0.113.7');

    expect(find).toHaveBeenCalledWith({ active: true, expiresAt: { $not: { $lte: 1000 } } });
  });

  it.each([
    ['keep the bans', 29_999, 1],
    ['read the bans again', 30_000, 2],
  ])('should %s after %s ms', async (_case, ms, readCount) => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(0);
    const find = vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([]) } as never);
    await isIpBanned('203.0.113.7');

    now.mockReturnValue(ms);
    await isIpBanned('203.0.113.7');

    expect(find).toHaveBeenCalledTimes(readCount);
  });

  it('should read the bans again once the cache is cleared', async () => {
    const find = vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([]) } as never);
    await isIpBanned('203.0.113.7');

    clearBanCache();
    await isIpBanned('203.0.113.7');

    expect(find).toHaveBeenCalledTimes(2);
  });
});

describe('isCountryBanned', () => {
  it('should recognize a banned country whatever the case', async () => {
    vi.spyOn(BanModel, 'find').mockReturnValue({
      exec: () => Promise.resolve([{ type: 'COUNTRY', value: 'FR' }]),
    } as never);

    const isBanned = await isCountryBanned('fr');

    expect(isBanned).toBe(true);
  });

  it.each([
    ['another country', { type: 'COUNTRY', value: 'DE' }],
    ['an IP', { type: 'IP', value: 'FR' }],
  ])('should ignore a ban of %s', async (_case, ban) => {
    vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([ban]) } as never);

    const isBanned = await isCountryBanned('FR');

    expect(isBanned).toBe(false);
  });

  it.each([null, undefined, ''])('should never ban the unknown country %o', async (country) => {
    vi.spyOn(BanModel, 'find').mockReturnValue({
      exec: () => Promise.resolve([{ type: 'COUNTRY', value: '' }]),
    } as never);

    const isBanned = await isCountryBanned(country);

    expect(isBanned).toBe(false);
  });
});
