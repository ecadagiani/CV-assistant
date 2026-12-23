import { describe, expect, it, vi } from 'vitest';

import {
  getDateTimeText,
  getDurationText,
  getEventPeriod,
  getEventPeriodText,
  getMonthRangeText,
  yearOf,
} from './date.ts';

const date = (month: string) => `${month}-01T00:00:00.000Z`;
/** A month as the module counts them. */
const month = (year: number, monthIndex: number) => year * 12 + monthIndex;
const NOW = new Date(2013, 4, 20);

/** Says which text is asked for, and with what. */
const t = vi.fn((key: string, options: object) => `${key} ${JSON.stringify(options)}`);

describe('getDateTimeText', () => {
  it('leaves out the current year, and only that one', () => {
    expect(getDateTimeText('en', new Date(2013, 0, 9, 8, 5), NOW)).toBe('1/9, 8:05 AM');
    expect(getDateTimeText('en', new Date(2012, 0, 9, 8, 5), NOW)).toBe('1/9/2012, 8:05 AM');
  });
});

describe('getEventPeriod', () => {
  it('counts both end months', () => {
    expect(getEventPeriod({ end: date('2013-03'), start: date('2012-02') }, NOW)).toStrictEqual({
      first: month(2012, 1),
      isOngoing: false,
      last: month(2013, 2),
    });
  });

  it('gives its only month to an event without an end', () => {
    expect(getEventPeriod({ start: date('2012-02') }, NOW)).toMatchObject({
      first: month(2012, 1),
      last: month(2012, 1),
    });
  });

  it('takes an ongoing event to the current month', () => {
    expect(getEventPeriod({ ongoing: true, start: date('2013-02') }, NOW)).toStrictEqual({
      first: month(2013, 1),
      isOngoing: true,
      last: month(2013, 4),
    });
    expect(getEventPeriod({ ongoing: true, start: date('2013-05') }, NOW)).toMatchObject({ isOngoing: true });
  });

  it('gives its first month to an ongoing event that has not started', () => {
    expect(getEventPeriod({ ongoing: true, start: date('2013-06') }, NOW)).toStrictEqual({
      first: month(2013, 5),
      isOngoing: false,
      last: month(2013, 5),
    });
  });

  it('lets the end win over ongoing', () => {
    const event = { end: date('2012-07'), ongoing: true, start: date('2012-02') };
    expect(getEventPeriod(event, NOW)).toMatchObject({ isOngoing: false, last: month(2012, 6) });
  });

  it('never ends before it starts', () => {
    const event = { end: date('2012-01'), start: date('2012-02') };
    expect(getEventPeriod(event, NOW)).toMatchObject({ first: month(2012, 1), last: month(2012, 1) });
  });
});

describe('yearOf', () => {
  it('changes in January', () => {
    expect([month(2011, 11), month(2012, 0)].map(yearOf)).toStrictEqual([2011, 2012]);
  });
});

describe('getMonthRangeText', () => {
  it('gives one month in full', () => {
    expect(getMonthRangeText('en', month(2012, 3), month(2012, 3))).toBe('April 2012');
  });

  it('names the year once when both months are in it', () => {
    expect(getMonthRangeText('en', month(2012, 1), month(2012, 6))).toBe('Feb – Jul 2012');
    expect(getMonthRangeText('fr', month(2010, 9), month(2013, 3))).toBe('oct. 2010 – avr. 2013');
  });
});

describe('getDurationText', () => {
  it.each([
    [1, 'MonthOne', { months: 1, years: 0 }],
    [5, 'MonthPlural', { months: 5, years: 0 }],
    [12, 'YearOne', { months: 0, years: 1 }],
    [13, 'YearOneMonthOne', { months: 1, years: 1 }],
    [24, 'YearPlural', { months: 0, years: 2 }],
    [27, 'YearPluralMonthPlural', { months: 3, years: 2 }],
  ])('counts the years in %i months', (nbMonths, context, count) => {
    getDurationText(t, nbMonths);
    expect(t).toHaveBeenLastCalledWith('eventDuration', { context, ...count });
  });

  it('stays on one line', () => {
    expect(getDurationText(() => '3 years and 2 months', 38)).toBe('3\u00A0years\u00A0and\u00A02\u00A0months');
  });
});

describe('getEventPeriodText', () => {
  const textOf = (event: Parameters<typeof getEventPeriod>[0]) =>
    getEventPeriodText(t, 'en', getEventPeriod(event, NOW));

  it('gives both ends of a period and its duration', () => {
    expect(textOf({ end: date('2013-03'), start: date('2012-02') })).toBe(
      'Feb 2012 – Mar 2013\u00A0· eventDuration\u00A0{"context":"YearOneMonthPlural","months":2,"years":1}',
    );
  });

  it('dates an ongoing event from its start, without a duration', () => {
    expect(textOf({ ongoing: true, start: date('2011-08') })).toBe('eventSince {"date":"August 2011"}');
  });

  it('gives the only month of an event in full', () => {
    expect(textOf({ start: date('2012-02') })).toBe('February 2012');
    expect(textOf({ end: date('2012-02'), start: date('2012-02') })).toBe('February 2012');
  });
});
