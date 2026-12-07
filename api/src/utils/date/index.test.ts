import { afterEach, describe, expect, it, vi } from 'vitest';

import { getDaysUntilEndOfMonth, parseDateFromWeek } from './index.ts';

afterEach(() => {
  vi.useRealTimers();
});

describe('date utils', () => {
  it('parses a "YYYY-WW" ISO week to the Monday of that week', () => {
    vi.useFakeTimers({ now: new Date('2026-03-11T12:00:00') });

    expect(parseDateFromWeek('2021-10')).toStrictEqual(new Date(2021, 2, 8)); // Monday 8 March 2021
  });

  it('returns a week of the previous year when today falls in the last ISO week of the year before', () => {
    // characterization: the week-year comes from today's day and month moved to the given year;
    // 1 January 2021 belongs to week 53 of 2020, so on 1 January '2021-10' gives a week of 2020
    vi.useFakeTimers({ now: new Date('2027-01-01T12:00:00') });

    expect(parseDateFromWeek('2021-10')).toStrictEqual(new Date(2020, 2, 2));
  });

  it('counts the days left in the current month, today excluded', () => {
    vi.useFakeTimers({ now: new Date('2026-02-10T12:00:00') });

    expect(getDaysUntilEndOfMonth()).toBe(18);
  });
});
