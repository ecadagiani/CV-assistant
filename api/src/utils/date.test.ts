import { afterEach, describe, expect, it, vi } from 'vitest';

import { getDaysUntilEndOfMonth, parseDateFromWeek } from './date.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('date utils', () => {
  it('parses a "YYYY-WW" ISO week to a day of that week', () => {
    const date = parseDateFromWeek('2021-10');

    expect(date.getFullYear()).toBe(2021);
    expect(date.getMonth()).toBe(2); // week 10 of 2021 is in March
  });

  it('counts the days left in the current month, today excluded', () => {
    vi.useFakeTimers({ now: new Date('2026-02-10T12:00:00') });

    expect(getDaysUntilEndOfMonth()).toBe(18);
  });
});
