import { describe, expect, it } from 'vitest';

import {
  getDurationText,
  getEventPeriod,
  getEventPeriodText,
  getMonthRangeText,
  getShortRangeText,
  yearOf,
} from './eventPeriod.ts';

const date = (month: string) => `${month}-01T00:00:00.000Z`;
/** A month as the module counts them. */
const month = (year: number, monthIndex: number) => year * 12 + monthIndex;
const NOW = new Date(2013, 4, 20);

/** Says which text is asked for, and with what. */
const t = (key: string, options: object) => `${key} ${JSON.stringify(options)}`;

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

describe('getShortRangeText', () => {
  it('shortens one month too', () => {
    expect(getShortRangeText('en', month(2012, 3), month(2012, 3))).toBe('Apr 2012');
    expect(getShortRangeText('en', month(2012, 1), month(2012, 2))).toBe('Feb – Mar 2012');
  });
});

describe('getDurationText', () => {
  it.each([
    [1, '1 month', '1 mois'],
    [5, '5 months', '5 mois'],
    [12, '1 year', '1 an'],
    [13, '1 year and 1 month', '1 an et 1 mois'],
    [24, '2 years', '2 ans'],
    [27, '2 years and 3 months', '2 ans et 3 mois'],
  ])('counts the years in %i months, on one line', (nbMonths, english, french) => {
    const onOneLine = (text: string) => text.replaceAll(' ', '\u00A0');
    expect(getDurationText('en', nbMonths)).toBe(onOneLine(english));
    expect(getDurationText('fr', nbMonths)).toBe(onOneLine(french));
  });
});

describe('getEventPeriodText', () => {
  const textOf = (event: Parameters<typeof getEventPeriod>[0]) =>
    getEventPeriodText(t, 'en', getEventPeriod(event, NOW));

  it('gives both ends of a period and its duration', () => {
    expect(textOf({ end: date('2013-03'), start: date('2012-02') })).toBe(
      'Feb 2012 – Mar 2013\u00A0· 1\u00A0year\u00A0and\u00A02\u00A0months',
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
