/* eslint-disable @typescript-eslint/naming-convention -- the names of the brokers */
import _ from 'lodash';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BanModel } from '../models/ban.ts';
import { logError } from '../utils/logger.ts';
import { clearBanCache, getIpData, isCountryBanned, isIpBanned } from './ipController.ts';

beforeEach(() => {
  clearBanCache();
  // the brokers in their order in the file: ipapi, ip.guide, ipinfo, ipdata
  vi.spyOn(_, 'shuffle').mockImplementation((brokers) => _.values(brokers));
});

describe('getIpData', () => {
  it.each(['not-an-ip', undefined])('should refuse %o, which is not an IP address', async (ip) => {
    await expect(getIpData(ip)).rejects.toThrow('Invalid IP address');
  });

  it('should give the location found by the first broker', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ city: 'Lyon', country: 'FR', region: 'ARA' }));

    const location = await getIpData('203.0.113.7');

    expect(location).toStrictEqual({ city: 'Lyon', country: 'FR', region: 'ARA' });
  });

  it('should ask no other broker once one has answered', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ country: 'FR' }));

    await getIpData('203.0.113.7');

    expect(fetch).toHaveBeenCalledOnce();
  });

  it('should ask the next broker when one cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(Response.json({ location: { city: 'Nantes', country: 'France' } }));

    const location = await getIpData('203.0.113.7');

    expect(location).toStrictEqual({ city: 'Nantes', country: 'France', region: null });
  });

  it.each([
    ['an error status', Response.json({ country: 'FR' }, { status: 429 })],
    ['an error in its body', Response.json({ error: true, reason: 'RateLimited' })],
    ['a page instead of JSON', new Response('<html></html>')],
  ])('should ask the next broker when one answers with %s', async (_case, answer) => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer)
      .mockResolvedValueOnce(Response.json({ location: { city: 'Nantes', country: 'France' } }));

    const location = await getIpData('203.0.113.7');

    expect(location).toStrictEqual({ city: 'Nantes', country: 'France', region: null });
  });

  it('should ask every broker at its own address when none answers', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    await getIpData('203.0.113.7');

    expect(fetch.mock.calls.map(([url]) => url)).toStrictEqual([
      'https://ipapi.co/203.0.113.7/json/',
      'https://ip.guide/203.0.113.7',
      'https://ipinfo.io/203.0.113.7/json',
      'https://api.ipdata.co/203.0.113.7?api-key=',
    ]);
  });

  it('should give an empty location when no broker answers', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    const location = await getIpData('203.0.113.7');

    expect(location).toStrictEqual({ city: null, country: null, region: null });
  });

  it('should ask the brokers in the order of the draw', async () => {
    vi.spyOn(_, 'shuffle').mockImplementation((brokers) => _.values(brokers).slice(-1)); // only ipdata
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}));

    await getIpData('203.0.113.7');

    expect(fetch.mock.calls[0]?.[0]).toBe('https://api.ipdata.co/203.0.113.7?api-key=');
  });

  it('should prefer the country code of the network in the answer of ip.guide', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(
        Response.json({ location: { country: 'France' }, network: { autonomous_system: { country: 'FR' } } }),
      );

    const { country } = await getIpData('203.0.113.7');

    expect(country).toBe('FR');
  });

  it('should read the country code in the answer of ipdata', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(Response.json({ city: 'Lille', country_code: 'FR', region: 'HDF' }));

    const location = await getIpData('203.0.113.7');

    expect(location).toStrictEqual({ city: 'Lille', country: 'FR', region: 'HDF' });
  });

  it('should drop the request to a broker after 2 seconds', async () => {
    const { signal } = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(signal);
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ country: 'FR' }));

    await getIpData('203.0.113.7');

    expect(timeout).toHaveBeenCalledWith(2000);
    expect(fetch.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it('should share 4 seconds between the brokers', async () => {
    // the search starts at 0, and its four brokers are due at 0, 1500, 3000 and 4000
    vi.spyOn(Date, 'now')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(1500)
      .mockReturnValueOnce(3000)
      .mockReturnValueOnce(4000);
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    await getIpData('203.0.113.7');

    expect(timeout.mock.calls).toStrictEqual([[2000], [2000], [1000]]);
  });

  it('should log why a broker failed, without its URL', async () => {
    const reason = Object.assign(new Error('other side closed'), { url: 'https://api.example.com?api-key=secret' });
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('fetch failed', { cause: reason }))
      .mockResolvedValueOnce(Response.json({}));

    await getIpData('203.0.113.7');

    expect(logError).toHaveBeenCalledExactlyOnceWith(
      {},
      'Fetching IP data from ipapi - ip=203.0.113.7',
      'Error: other side closed',
    );
  });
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

  it('should keep the bans for 30 seconds', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(0);
    const find = vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([]) } as never);
    await isIpBanned('203.0.113.7');

    now.mockReturnValue(29_999);
    await isIpBanned('203.0.113.7');

    expect(find).toHaveBeenCalledOnce();
  });

  it('should read the bans again after 30 seconds', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(0);
    const find = vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([]) } as never);
    await isIpBanned('203.0.113.7');

    now.mockReturnValue(30_000);
    await isIpBanned('203.0.113.7');

    expect(find).toHaveBeenCalledTimes(2);
  });

  it('should read the bans again once the cache is cleared', async () => {
    const find = vi.spyOn(BanModel, 'find').mockReturnValue({ exec: () => Promise.resolve([]) } as never);
    await isIpBanned('203.0.113.7');

    clearBanCache();
    await isIpBanned('203.0.113.7');

    expect(find).toHaveBeenCalledTimes(2);
  });

  it('should read the bans again after a read that failed', async () => {
    vi.spyOn(BanModel, 'find')
      .mockReturnValueOnce({ exec: () => Promise.reject(new Error('database down')) } as never)
      .mockReturnValueOnce({ exec: () => Promise.resolve([{ type: 'IP', value: '203.0.113.7' }]) } as never);
    await expect(isIpBanned('203.0.113.7')).rejects.toThrow('database down');

    const isBanned = await isIpBanned('203.0.113.7');

    expect(isBanned).toBe(true);
  });

  it('should not keep a read that started before the cache was cleared', async () => {
    vi.spyOn(BanModel, 'find')
      .mockReturnValueOnce({ exec: () => Promise.resolve([]) } as never)
      .mockReturnValueOnce({ exec: () => Promise.resolve([{ type: 'IP', value: '203.0.113.7' }]) } as never);
    const checkBeforeTheBan = isIpBanned('203.0.113.7');
    clearBanCache();
    await checkBeforeTheBan;

    const isBanned = await isIpBanned('203.0.113.7');

    expect(isBanned).toBe(true);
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
