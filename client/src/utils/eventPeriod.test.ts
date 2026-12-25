import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  getDurationText,
  getEventPeriod,
  getEventPeriodText,
  getMonthRangeText,
  getShortRangeText,
  yearOf,
} from './eventPeriod';

// months are counted from the year 0: January 2000 is 24000, and January 2001 is 24012

describe('yearOf', () => {
  it.each([
    [1999, 23_999],
    [2000, 24_000],
    [2000, 24_011],
  ])('should be %i when the month is %i', (expected, month) => {
    expect(yearOf(month)).toBe(expected);
  });
});

describe('getEventPeriod', () => {
  const MAY_2001 = new Date(2001, 4, 20);

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should last from the first month to the last one', () => {
    const event = { end: '2001-03-01T00:00:00.000Z', start: '2000-02-01T00:00:00.000Z' };

    expect(getEventPeriod(event, MAY_2001)).toStrictEqual({ first: 24_001, isOngoing: false, last: 24_014 });
  });

  it('should last one month when it has no end', () => {
    const event = { start: '2000-02-01T00:00:00.000Z' };

    expect(getEventPeriod(event, MAY_2001)).toStrictEqual({ first: 24_001, isOngoing: false, last: 24_001 });
  });

  it('should last until the current month when it is ongoing', () => {
    const event = { ongoing: true, start: '2000-02-01T00:00:00.000Z' };

    expect(getEventPeriod(event, MAY_2001)).toStrictEqual({ first: 24_001, isOngoing: true, last: 24_016 });
  });

  it('should be ongoing from the month when it starts', () => {
    const event = { ongoing: true, start: '2001-05-01T00:00:00.000Z' };

    expect(getEventPeriod(event, MAY_2001)).toStrictEqual({ first: 24_016, isOngoing: true, last: 24_016 });
  });

  it('should last one month when it is ongoing but has not started', () => {
    const event = { ongoing: true, start: '2001-06-01T00:00:00.000Z' };

    expect(getEventPeriod(event, MAY_2001)).toStrictEqual({ first: 24_017, isOngoing: false, last: 24_017 });
  });

  it('should be over when it has an end, even marked as ongoing', () => {
    const event = { end: '2000-07-01T00:00:00.000Z', ongoing: true, start: '2000-02-01T00:00:00.000Z' };

    expect(getEventPeriod(event, MAY_2001)).toStrictEqual({ first: 24_001, isOngoing: false, last: 24_006 });
  });

  it('should last one month when its end comes before its start', () => {
    const event = { end: '2000-01-01T00:00:00.000Z', start: '2000-02-01T00:00:00.000Z' };

    expect(getEventPeriod(event, MAY_2001)).toStrictEqual({ first: 24_001, isOngoing: false, last: 24_001 });
  });

  it('should keep the month of the API when the clock of the visitor is behind it', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');

    expect(getEventPeriod({ start: '2000-02-01T00:00:00.000Z' }, MAY_2001).first).toBe(24_001);
  });
});

describe('getMonthRangeText', () => {
  it('should give one month in full', () => {
    expect(getMonthRangeText('en', 24_003, 24_003)).toBe('April 2000');
  });

  it('should give the year once when both months are in it', () => {
    expect(getMonthRangeText('en', 24_001, 24_006)).toBe('Feb – Jul 2000');
  });

  it('should give both years when they differ', () => {
    expect(getMonthRangeText('fr', 24_009, 24_039)).toBe('oct. 2000 – avr. 2003');
  });
});

describe('getShortRangeText', () => {
  it('should shorten one month too', () => {
    expect(getShortRangeText('en', 24_003, 24_003)).toBe('Apr 2000');
  });

  it('should give two months as a range', () => {
    expect(getShortRangeText('en', 24_001, 24_002)).toBe('Feb – Mar 2000');
  });
});

describe('getDurationText', () => {
  it.each([
    [1, 'en', '1\u00A0month'],
    [5, 'en', '5\u00A0months'],
    [12, 'en', '1\u00A0year'],
    [13, 'en', '1\u00A0year\u00A0and\u00A01\u00A0month'],
    [27, 'en', '2\u00A0years\u00A0and\u00A03\u00A0months'],
    [1, 'fr', '1\u00A0mois'],
    [27, 'fr', '2\u00A0ans\u00A0et\u00A03\u00A0mois'],
  ])('should write %i months on one line in %s', (monthCount, language, expected) => {
    expect(getDurationText(language, monthCount)).toBe(expected);
  });
});

describe('getEventPeriodText', () => {
  it('should give both months and the duration, which counts the two of them', () => {
    const text = getEventPeriodText(vi.fn(), 'en', { first: 24_001, isOngoing: false, last: 24_014 });

    expect(text).toBe('Feb 2000 – Mar 2001\u00A0· 1\u00A0year\u00A0and\u00A02\u00A0months');
  });

  it('should give one month in full when the event lasts no longer', () => {
    const text = getEventPeriodText(vi.fn(), 'en', { first: 24_001, isOngoing: false, last: 24_001 });

    expect(text).toBe('February 2000');
  });

  it('should say since when the event goes on', () => {
    const t = vi.fn().mockReturnValue('Since August 2000');

    const text = getEventPeriodText(t, 'en', { first: 24_007, isOngoing: true, last: 24_016 });

    expect(text).toBe('Since August 2000');
    expect(t).toHaveBeenCalledExactlyOnceWith('event_since', { date: 'August 2000' });
  });
});
