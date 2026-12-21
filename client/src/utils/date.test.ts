import { describe, expect, it, vi } from 'vitest';

import {
  getDateDurationText,
  getEventPeriodText,
  getNbMonthsBetweenDates,
  getSinceDateText,
  isOngoing,
} from './date.ts';

const month = (year: number, monthIndex: number) => new Date(year, monthIndex);

describe('getNbMonthsBetweenDates', () => {
  it('counts the months between two dates, across years', () => {
    expect(getNbMonthsBetweenDates(month(2020, 0), month(2020, 0))).toBe(0);
    expect(getNbMonthsBetweenDates(month(2020, 10), month(2021, 2))).toBe(4);
  });

  it('leaves out the months inside a time skip, but not its bounds', () => {
    const skip = { end: month(2020, 6), start: month(2020, 2) }; // 4 months apart: 3 removed
    expect(getNbMonthsBetweenDates(month(2020, 0), month(2021, 0), [skip])).toBe(9);
  });
});

describe('getDateDurationText', () => {
  it('passes the years and months, with the plural context, to the translation', () => {
    const t = vi.fn((key: string, options: unknown) => ({ key, options }));

    expect(getDateDurationText(t, month(2020, 0), month(2021, 1))).toStrictEqual({
      key: 'eventDuration',
      options: { context: 'YearOneMonthOne', months: 1, years: 1 },
    });
    expect(getDateDurationText(t, month(2020, 0), month(2022, 3))).toMatchObject({
      options: { context: 'YearPluralMonthPlural', months: 3, years: 2 },
    });
    expect(getDateDurationText(t, month(2020, 0), month(2020, 1))).toMatchObject({
      options: { context: 'MonthOne', months: 1, years: 0 },
    });
  });

  it('returns nothing without both dates', () => {
    expect(getDateDurationText(vi.fn(), month(2020, 0), undefined)).toBeUndefined();
  });
});

describe('getSinceDateText', () => {
  it('names the month and year of the start in the language', () => {
    const t = vi.fn((key: string, options: unknown) => ({ key, options }));

    expect(getSinceDateText(t, 'fr', month(2025, 0))).toStrictEqual({
      key: 'eventSince',
      options: { date: 'janvier 2025' },
    });
    expect(getSinceDateText(t, 'en', month(2025, 1))).toMatchObject({ options: { date: 'February 2025' } });
  });

  it('reads "Since" for a start in the current month, and "From" for a later one', () => {
    const t = vi.fn((key: string) => key);
    const now = new Date(2025, 4, 20);

    expect(getSinceDateText(t, 'en', month(2025, 4), now)).toBe('eventSince');
    expect(getSinceDateText(t, 'en', month(2025, 5), now)).toBe('eventFrom');
  });
});

describe('isOngoing', () => {
  it('lets end win over ongoing', () => {
    expect(isOngoing({ ongoing: true })).toBe(true);
    expect(isOngoing({ end: month(2020, 0), ongoing: true })).toBe(false);
    expect(isOngoing({})).toBe(false);
  });
});

describe('getEventPeriodText', () => {
  const t = vi.fn((key: string, options: unknown) => ({ key, options }));
  const now = new Date(2025, 4, 20);

  it('dates an ongoing event from its start', () => {
    expect(getEventPeriodText(t, 'en', { ongoing: true, start: month(2024, 5) }, now)).toStrictEqual({
      key: 'eventSince',
      options: { date: 'June 2024' },
    });
  });

  it('gives the duration of an event with an end, even flagged ongoing, and nothing for a point', () => {
    const ended = { end: month(2021, 1), ongoing: true, start: month(2020, 0) };
    expect(getEventPeriodText(t, 'en', ended, now)).toMatchObject({ key: 'eventDuration' });
    expect(getEventPeriodText(t, 'en', { start: month(2020, 0) }, now)).toBeUndefined();
  });
});
