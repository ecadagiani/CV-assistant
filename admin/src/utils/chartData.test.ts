import { describe, expect, it } from 'vitest';

import { isChartEmpty } from './chartData.ts';

describe('isChartEmpty', () => {
  it('is empty without days, without series, or with only missing values', () => {
    expect(isChartEmpty({ datasets: [{ data: [], label: 'a' }], labels: [], type: 'line' })).toBe(true);
    expect(isChartEmpty({ datasets: [], labels: ['2026-11-01'], type: 'line' })).toBe(true);
    expect(isChartEmpty({ datasets: [{ data: [null, null], label: 'a' }], labels: ['d1', 'd2'], type: 'line' })).toBe(
      true,
    );
  });

  it('is not empty with a day at 0: zero activity is a value', () => {
    expect(isChartEmpty({ datasets: [{ data: [0], label: 'a' }], labels: ['2026-11-01'], type: 'line' })).toBe(false);
  });

  it('is empty for a pie whose slices add up to 0', () => {
    expect(isChartEmpty({ data: [], labels: [], type: 'pie' })).toBe(true);
    expect(isChartEmpty({ data: [0, 0], labels: ['a', 'b'], type: 'pie' })).toBe(true);
    expect(isChartEmpty({ data: [0, 3], labels: ['a', 'b'], type: 'pie' })).toBe(false);
  });
});
