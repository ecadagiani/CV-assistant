import { describe, expect, it } from 'vitest';

import { findTimeSkipsForEvent, getTimelineMonths, parseServerTimelineData } from './utils.ts';

const month = (year: number, monthIndex: number) => new Date(year, monthIndex);
/** The fields of an event that the timeline layout does not read. */
const DISPLAY = { text: 'Text', timelinePosition: 0, title: 'Title' };

describe('parseServerTimelineData', () => {
  it('turns the event dates into the first day of their month', () => {
    const parsed = parseServerTimelineData({
      events: [
        { ...DISPLAY, end: '2020-03-10', id: 'a', start: '2020-01-15' },
        { ...DISPLAY, id: 'b', start: '2021-01-01' },
      ],
      params: { skipMinLength: 3 },
    });

    expect(parsed).toStrictEqual({
      events: [
        { ...DISPLAY, end: month(2020, 2), id: 'a', start: month(2020, 0) },
        { ...DISPLAY, end: undefined, id: 'b', start: month(2021, 0) },
      ],
      params: { skipMinLength: 3 },
    });
  });
});

describe('getTimelineMonths', () => {
  it('lists the months from the most recent, and skips a long empty period', () => {
    const timeline = parseServerTimelineData({
      events: [
        { ...DISPLAY, end: '2020-03-10', id: 'a', start: '2020-01-15' },
        { ...DISPLAY, id: 'b', start: '2021-01-01' },
      ],
    });

    const months = getTimelineMonths(timeline).map((m) => ({
      date: m.date,
      events: m.events.map((event) => event.id),
      isEndOfLine: m.isEndOfLine,
      isSkip: m.isSkip,
      withName: m.withName,
    }));

    expect(months).toStrictEqual([
      // dotted line from here to April 2020: May to December 2020 are skipped
      { date: month(2021, 0), events: ['b'], isEndOfLine: false, isSkip: true, withName: true },
      { date: month(2020, 3), events: [], isEndOfLine: false, isSkip: false, withName: true },
      { date: month(2020, 2), events: ['a'], isEndOfLine: false, isSkip: false, withName: true },
      { date: month(2020, 1), events: [], isEndOfLine: false, isSkip: false, withName: false },
      { date: month(2020, 0), events: [], isEndOfLine: true, isSkip: false, withName: true },
    ]);
  });
});

describe('getTimelineMonths of an empty timeline', () => {
  it('has no month', () => {
    expect(getTimelineMonths({ events: [] })).toStrictEqual([]);
  });
});

describe('findTimeSkipsForEvent', () => {
  it('keeps the skips that start or end inside the event', () => {
    const event = { end: month(2020, 11), start: month(2020, 0) };
    const inside = { end: month(2020, 6), start: month(2020, 2) };
    const overlappingStart = { end: month(2020, 1), start: month(2019, 6) };
    const outside = { end: month(2021, 6), start: month(2021, 2) };

    expect(findTimeSkipsForEvent(event, [inside, overlappingStart, outside])).toStrictEqual([inside, overlappingStart]);
  });
});
