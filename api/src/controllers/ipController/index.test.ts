/**
 * Location of an IP from four free brokers (axios mocked), tried in random order until one
 * answers, and the bans set in the back-office (Ban model mocked).
 */
/* eslint-disable @typescript-eslint/naming-convention -- the broker answers are snake_case */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BanModel from '../../models/ban/index.ts';
import { logError } from '../../utils/logger/index.ts';
import { clearBanCache, getIpData, isCountryBanned, isIpBanned } from './index.ts';

const { get, shuffle } = vi.hoisted(() => ({
  get: vi.fn<(url: string, config: { signal: AbortSignal }) => Promise<unknown>>(),
  // the brokers in their declared order: ipapi, ip.guide, ipinfo, ipdata
  shuffle: vi.fn((items: unknown[]) => [...items]),
}));

vi.mock('axios', () => ({ default: { get } }));
vi.mock('lodash', async (importOriginal) => {
  const lodash = await importOriginal<{ default: object }>();
  return { default: { ...lodash.default, shuffle } };
});

const IP = '203.0.113.7';

describe('getIpData', () => {
  it('rejects a value that is not an IP address', async () => {
    await expect(getIpData('not-an-ip')).rejects.toThrow('Invalid IP address');
    expect(get).not.toHaveBeenCalled();
  });

  it('shuffles the brokers on every call', async () => {
    get.mockResolvedValue({ data: { city: 'c', country: 'FR', region: 'r' } });

    await getIpData(IP);

    expect(shuffle).toHaveBeenCalledOnce();
  });

  it('stops at the first broker that answers', async () => {
    get.mockResolvedValueOnce({ data: { city: 'Lyon', country: 'FR', region: 'ARA' } });

    expect(await getIpData(IP)).toStrictEqual({ city: 'Lyon', country: 'FR', region: 'ARA' });
    expect(get.mock.calls.map(([url]) => url)).toStrictEqual([`https://ipapi.co/${IP}/json/`]);
  });

  it('tries the next broker after a network error or an error answer', async () => {
    get
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce({ data: { error: true, reason: 'quota' } })
      .mockResolvedValueOnce({ data: { city: 'Paris', country: 'FR', region: 'IDF' } });

    expect(await getIpData(IP)).toStrictEqual({ city: 'Paris', country: 'FR', region: 'IDF' });
    expect(get.mock.calls.map(([url]) => url)).toStrictEqual([
      `https://ipapi.co/${IP}/json/`,
      `https://ip.guide/${IP}`,
      `http://ipinfo.io/${IP}/json`,
    ]);
  });

  it('reads the location from the answer of each broker', async () => {
    get.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({
      data: { location: { city: 'Nantes', country: 'France' }, network: { autonomous_system: { country: 'FR' } } },
    });

    expect(await getIpData(IP)).toStrictEqual({ city: 'Nantes', country: 'FR', region: null });
  });

  it('reads country_code from ipdata', async () => {
    get
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce({ data: { city: 'Lille', country_code: 'FR', region: 'HDF' } });

    expect(await getIpData(IP)).toStrictEqual({ city: 'Lille', country: 'FR', region: 'HDF' });
    expect(get.mock.calls[3]?.[0]).toMatch(new RegExp(`^https://api\\.ipdata\\.co/${IP}\\?api-key=`));
  });

  it('returns null fields when every broker fails', async () => {
    get.mockRejectedValue(new Error('down'));

    expect(await getIpData(IP)).toStrictEqual({ city: null, country: null, region: null });
    expect(get).toHaveBeenCalledTimes(4);
  });
});

describe('getIpData with brokers that never answer', () => {
  const UNKNOWN = { city: null, country: null, region: null };
  const hang = () => new Promise(() => undefined);

  /** Runs getIpData for `ms` milliseconds: its result, or 'pending'. */
  async function getIpDataWithin(ms: number) {
    let result: 'pending' | Awaited<ReturnType<typeof getIpData>> = 'pending';
    void getIpData(IP).then((ipData) => (result = ipData));
    await vi.advanceTimersByTimeAsync(ms);
    return result;
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives up on a broker after 2 seconds, closes its connection and tries the next one', async () => {
    get.mockImplementationOnce(hang).mockResolvedValueOnce({ data: { location: { city: 'Nantes', country: 'FR' } } });

    expect(await getIpDataWithin(1999)).toBe('pending');
    expect(get.mock.calls[0]?.[1].signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls.map(([, { signal }]) => signal.aborted)).toStrictEqual([true, false]);
  });

  it('returns the location of the broker that answers after one that timed out', async () => {
    get.mockImplementationOnce(hang).mockResolvedValueOnce({ data: { location: { city: 'Nantes', country: 'FR' } } });

    expect(await getIpDataWithin(2000)).toStrictEqual({ city: 'Nantes', country: 'FR', region: null });
  });

  it('returns null fields after 4 seconds, without calling the brokers left', async () => {
    get.mockImplementation(hang);

    expect(await getIpDataWithin(4000)).toStrictEqual(UNKNOWN);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('gives the last broker only the time left of the 4 seconds', async () => {
    const failAfter = (ms: number) => () =>
      new Promise((_resolve, reject) => {
        setTimeout(reject, ms, new Error('down'));
      });
    get.mockImplementationOnce(failAfter(1500)).mockImplementationOnce(failAfter(1500)).mockImplementation(hang);

    expect(await getIpDataWithin(4000)).toStrictEqual(UNKNOWN);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('logs a timeout with the name of the broker, without its URL, which holds the API key of ipdata', async () => {
    shuffle.mockImplementationOnce((items) => [...items].reverse()); // ipdata first
    get.mockImplementationOnce(hang).mockResolvedValueOnce({ data: { country: 'FR' } });

    await getIpDataWithin(2000);

    expect(get.mock.calls[0]?.[0]).toContain('api-key=');
    expect(vi.mocked(logError).mock.calls).toStrictEqual([
      [{}, `Fetching IP data from ipdata - ip=${IP}`, 'TimeoutError', 'Timed out after 2000 ms', undefined],
    ]);
  });
});

function activeBans(bans: { type: string; value: string }[]) {
  const exec = vi.fn(() => Promise.resolve(bans));
  const find = vi.spyOn(BanModel, 'find').mockReturnValue({ exec } as unknown as ReturnType<typeof BanModel.find>);
  return { find };
}

beforeEach(() => {
  clearBanCache();
});

describe('isIpBanned', () => {
  it('reads the active bans once, then keeps them 30 seconds', async () => {
    vi.useFakeTimers();
    try {
      const { find } = activeBans([]);

      expect(await isIpBanned(IP)).toBe(false);
      expect(find).toHaveBeenCalledWith({ active: true });

      activeBans([{ type: 'IP', value: IP }]);
      vi.advanceTimersByTime(29_999);
      expect(await isIpBanned(IP)).toBe(false);

      vi.advanceTimersByTime(1);
      expect(await isIpBanned(IP)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads the bans again once the cache is cleared', async () => {
    activeBans([]);
    expect(await isIpBanned(IP)).toBe(false);

    activeBans([{ type: 'IP', value: IP }]);
    clearBanCache();

    expect(await isIpBanned(IP)).toBe(true);
  });

  it('does not keep a read that failed', async () => {
    const exec = vi.fn(() => Promise.reject(new Error('database down')));
    vi.spyOn(BanModel, 'find').mockReturnValue({ exec } as unknown as ReturnType<typeof BanModel.find>);
    await expect(isIpBanned(IP)).rejects.toThrow('database down');

    activeBans([{ type: 'IP', value: IP }]);

    expect(await isIpBanned(IP)).toBe(true);
  });

  it('does not keep a read that started before the cache was cleared', async () => {
    let finishSlowRead: (bans: never[]) => void = () => undefined;
    const exec = vi.fn(() => new Promise<never[]>((resolve) => (finishSlowRead = resolve)));
    vi.spyOn(BanModel, 'find').mockReturnValue({ exec } as unknown as ReturnType<typeof BanModel.find>);
    const beforeTheBan = isIpBanned(IP);

    clearBanCache();
    activeBans([{ type: 'IP', value: IP }]);
    finishSlowRead([]);

    expect(await beforeTheBan).toBe(false);
    expect(await isIpBanned(IP)).toBe(true);
  });

  it.each([
    [{ type: 'IP', value: IP }, true],
    [{ type: 'IP', value: '203.0.113.8' }, false],
    [{ type: 'IP_REGEX', value: '^203\\.0\\.113\\.' }, true],
    [{ type: 'IP_REGEX', value: '^198\\.' }, false],
    [{ type: 'COUNTRY', value: IP }, false],
  ])('with the ban %o, returns %s', async (ban, expected) => {
    activeBans([ban]);

    expect(await isIpBanned(IP)).toBe(expected);
  });
});

describe('isCountryBanned', () => {
  it('matches a country ban whatever the case', async () => {
    activeBans([
      { type: 'IP', value: 'fr' },
      { type: 'COUNTRY', value: 'FR' },
    ]);

    expect(await isCountryBanned('fr')).toBe(true);
  });

  it('ignores the bans of other countries and of IPs', async () => {
    activeBans([
      { type: 'IP', value: 'fr' },
      { type: 'COUNTRY', value: 'DE' },
    ]);

    expect(await isCountryBanned('FR')).toBe(false);
  });

  it.each([null, undefined, '', 42])('returns false without querying for the country %o', async (country) => {
    const { find } = activeBans([{ type: 'COUNTRY', value: 'FR' }]);

    expect(await isCountryBanned(country as string)).toBe(false);
    expect(find).not.toHaveBeenCalled();
  });
});
