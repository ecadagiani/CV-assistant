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

describe('getTimelineMonths with an ongoing event', () => {
  it('runs its bar to the current month, and keeps its card on its start month', () => {
    const timeline = parseServerTimelineData({
      events: [
        { ...DISPLAY, id: 'point', start: '2020-01-01' },
        { ...DISPLAY, id: 'ongoing', ongoing: true, start: '2020-02-01', timelinePosition: 1 },
      ],
      params: { skipMinLength: 10 },
    });

    const months = getTimelineMonths(timeline, new Date(2020, 4, 20)).map((m) => ({
      date: m.date,
      events: m.events.map((event) => [event.id, event.lineEnd]),
      isEndOfLine: m.isEndOfLine,
      withName: m.withName,
    }));

    expect(months).toStrictEqual([
      { date: month(2020, 4), events: [], isEndOfLine: true, withName: true },
      { date: month(2020, 3), events: [], isEndOfLine: false, withName: false },
      { date: month(2020, 2), events: [], isEndOfLine: false, withName: false },
      { date: month(2020, 1), events: [['ongoing', month(2020, 4)]], isEndOfLine: false, withName: true },
      { date: month(2020, 0), events: [['point', undefined]], isEndOfLine: false, withName: true },
    ]);
  });

  it('keeps the current month when the months before it are skipped', () => {
    const timeline = parseServerTimelineData({
      events: [{ ...DISPLAY, id: 'ongoing', ongoing: true, start: '2020-01-01', timelinePosition: 1 }],
      params: { skipKeepEndMonth: false, skipMinLength: 2 },
    });

    const months = getTimelineMonths(timeline, new Date(2021, 0));

    expect(months.map((m) => m.date)).toStrictEqual([month(2021, 0), month(2020, 1), month(2020, 0)]);
    expect(months[2]?.events[0]?.timeSkips).toStrictEqual([{ end: month(2021, 0), start: month(2020, 1) }]);
  });
});

describe('getTimelineMonths with an ongoing event that has not started its bar', () => {
  const ongoing = (start: string) => ({ ...DISPLAY, id: 'ongoing', ongoing: true, start });

  it('draws an event that starts in the current month as a point', () => {
    const timeline = parseServerTimelineData({ events: [ongoing('2020-05-01')] });

    const months = getTimelineMonths(timeline, new Date(2020, 4, 20));

    expect(months.map((m) => m.date)).toStrictEqual([month(2020, 4)]);
    expect(months[0]?.events[0]?.lineEnd).toBeUndefined();
    expect(months[0]?.isEndOfLine).toBe(false);
  });

  it('draws an event that starts after the current month as a point, without throwing', () => {
    const timeline = parseServerTimelineData({
      events: [{ ...DISPLAY, id: 'point', start: '2020-01-01' }, ongoing('2020-09-01')],
    });

    const months = getTimelineMonths(timeline, new Date(2020, 4, 20));

    expect(months[0]).toMatchObject({ date: month(2020, 8), isEndOfLine: false });
    expect(months[0]?.events[0]?.lineEnd).toBeUndefined();
  });
});

describe('parseServerTimelineData of an event with both end and ongoing', () => {
  it('keeps the end and drops ongoing: the event is a normal bar', () => {
    const timeline = parseServerTimelineData({
      events: [{ ...DISPLAY, end: '2020-03-01', id: 'ended', ongoing: true, start: '2020-01-01' }],
    });

    expect(timeline.events[0]).not.toHaveProperty('ongoing');
    const months = getTimelineMonths(timeline, new Date(2024, 0));
    expect(months.map((m) => m.date)).toStrictEqual([month(2020, 2), month(2020, 1), month(2020, 0)]);
    expect(months[0]?.events[0]?.lineEnd).toStrictEqual(month(2020, 2));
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
