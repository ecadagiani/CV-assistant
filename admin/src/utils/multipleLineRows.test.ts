import { describe, expect, it } from 'vitest';

import type { AdminDayIds } from '@cv-assistant/contract/admin.ts';

import { getMultipleLines } from './multipleLineRows.ts';

const DATA: AdminDayIds[] = [
  { date: '2026-01-01', ids: { a: 1, b: 2 } },
  { date: '2026-01-02' },
  { date: '2026-01-03', ids: { a: 3, c: 4 } },
];

describe('getMultipleLines', () => {
  it('gives the count of each id per day, 0 for an id absent that day, largest total first', () => {
    expect(getMultipleLines(DATA, false)).toStrictEqual({
      datasets: [
        { data: [1, 0, 3], label: 'a' },
        { data: [0, 0, 4], label: 'c' },
        { data: [2, 0, 0], label: 'b' },
      ],
      labels: ['2026-01-01', '2026-01-02', '2026-01-03'],
    });
  });

  it('adds up the days before when cumulative, an absent id keeping its total', () => {
    expect(getMultipleLines(DATA, true).datasets).toStrictEqual([
      { data: [1, 1, 4], label: 'a' },
      { data: [0, 0, 4], label: 'c' },
      { data: [2, 2, 2], label: 'b' },
    ]);
  });

  it('keeps the order of first appearance between ids of the same total', () => {
    const data: AdminDayIds[] = [{ date: '2026-01-01', ids: { x: 1, y: 1, z: 1 } }];

    expect(getMultipleLines(data, false).datasets.map((series) => series.label)).toStrictEqual(['x', 'y', 'z']);
  });

  it('gives no line for days without any id', () => {
    expect(getMultipleLines([{ date: '2026-01-01' }, { date: '2026-01-02' }], true)).toStrictEqual({
      datasets: [],
      labels: ['2026-01-01', '2026-01-02'],
    });
  });

  it('gives nothing for no data', () => {
    expect(getMultipleLines([], true)).toStrictEqual({ datasets: [], labels: [] });
  });
});
