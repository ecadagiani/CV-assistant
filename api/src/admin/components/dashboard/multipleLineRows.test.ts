import { describe, expect, it } from 'vitest';

import type { DayIds } from './multipleLineRows.ts';

import { getAllIds, getMultipleLineRows } from './multipleLineRows.ts';

const DATA: DayIds[] = [
  { date: '2026-01-01', ids: { a: 1, b: 2 } },
  { date: '2026-01-02' },
  { date: '2026-01-03', ids: { a: 3, c: 4 } },
];

describe('getAllIds', () => {
  it('lists each id once, in the order of their first appearance', () => {
    expect(getAllIds(DATA)).toStrictEqual(['a', 'b', 'c']);
  });

  it('gives no id for no data', () => {
    expect(getAllIds([])).toStrictEqual([]);
  });
});

describe('getMultipleLineRows', () => {
  it('gives the count of each id per day, 0 for an id absent that day', () => {
    expect(getMultipleLineRows(DATA, ['a', 'c'], false)).toStrictEqual([
      ['Date', 'a', 'c'],
      ['2026-01-01', 1, 0],
      ['2026-01-02', 0, 0],
      ['2026-01-03', 3, 4],
    ]);
  });

  it('adds up the days before when cumulative, an absent id keeping its total', () => {
    expect(getMultipleLineRows(DATA, ['a', 'b', 'c'], true)).toStrictEqual([
      ['Date', 'a', 'b', 'c'],
      ['2026-01-01', 1, 2, 0],
      ['2026-01-02', 1, 2, 0],
      ['2026-01-03', 4, 2, 4],
    ]);
  });

  it('gives only the header for no data', () => {
    expect(getMultipleLineRows([], ['a'], true)).toStrictEqual([['Date', 'a']]);
  });

  it('gives only the dates for no id', () => {
    expect(getMultipleLineRows(DATA, [], false)).toStrictEqual([
      ['Date'],
      ['2026-01-01'],
      ['2026-01-02'],
      ['2026-01-03'],
    ]);
  });
});
