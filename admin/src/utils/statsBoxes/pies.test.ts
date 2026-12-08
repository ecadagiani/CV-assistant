import { describe, expect, it } from 'vitest';

import { STATS_EMPTY, STATS_SAMPLE } from '../../../test/statsSample.ts';
import { getCountriesChart, getOriginsChart, MAX_SLICES, toSlices } from './pies.ts';

describe('toSlices', () => {
  it('sorts the slices largest first', () => {
    expect(
      toSlices([
        { count: 2, label: 'b' },
        { count: 5, label: 'a' },
      ]),
    ).toStrictEqual({ data: [5, 2], labels: ['a', 'b'] });
  });

  it('keeps up to the maximum of slices as they are', () => {
    const entries = Array.from({ length: MAX_SLICES }, (_, index) => ({ count: 100 - index, label: `c${index}` }));

    expect(toSlices(entries).labels).toHaveLength(MAX_SLICES);
    expect(toSlices(entries).labels).not.toContain('Other');
  });

  it('sums the smallest slices into Other past the maximum', () => {
    const entries = Array.from({ length: 12 }, (_, index) => ({ count: 12 - index, label: `c${index}` }));
    const slices = toSlices(entries);

    expect(slices.labels).toStrictEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'Other']);
    // 5 + 4 + 3 + 2 + 1 for c7 to c11
    expect(slices.data.at(-1)).toBe(15);
  });
});

describe('pie charts', () => {
  it('gives one slice per country and per origin', () => {
    expect(getCountriesChart(STATS_SAMPLE)).toStrictEqual({
      chart: { data: [40, 12, 3], labels: ['FR', 'US', 'Unspecified'], type: 'pie' },
      title: 'Countries of the conversations',
    });
    expect(getOriginsChart(STATS_SAMPLE).chart).toStrictEqual({
      data: [30, 20, 5],
      labels: ['linkedin', 'Unspecified', 'github'],
      type: 'pie',
    });
  });

  it('marks the last slice as Other when the smallest ones are summed', () => {
    const ipCountryRepartition = Array.from({ length: 20 }, (_, index) => ({
      count: 20 - index,
      country: `C${index}`,
    }));

    expect(getCountriesChart({ ...STATS_SAMPLE, ipCountryRepartition }).chart).toMatchObject({ lastIsOther: true });
  });

  it('gives no slice for a new database', () => {
    expect(getCountriesChart(STATS_EMPTY).chart).toStrictEqual({ data: [], labels: [], type: 'pie' });
  });
});
