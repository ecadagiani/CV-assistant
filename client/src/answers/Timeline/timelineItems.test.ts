/** A month is a plain number here, except for the dates of the API. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Month } from 'src/utils/eventPeriod';

import type { DatedEvent, TimelineItem } from './timelineItems';

import { findHighlight, toDatedEvents, toMonths, toStretches, toTimelineItems } from './timelineItems';

const dated = (id: string, first: Month, last: Month): DatedEvent => ({
  event: { id, start: '', text: '', title: '' },
  period: { first, isOngoing: false, last },
});

describe('toDatedEvents', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should put first the event that started last, then the one that ended last', () => {
    const events = [
      { end: '2010-06-01', id: 'short', start: '2010-01-01', text: '', title: '' },
      { end: '2012-01-01', id: 'long', start: '2010-01-01', text: '', title: '' },
      { end: '2011-04-01', id: 'recent', start: '2011-01-01', text: '', title: '' },
    ];

    const datedEvents = toDatedEvents(events, new Date(2020, 0, 1));

    expect(datedEvents.map(({ event }) => event.id)).toStrictEqual(['recent', 'long', 'short']);
  });

  // in UTC, it is already June in the first case, and still May in the second one
  it.each([
    {
      clock: '9 pm on 31 May in New York',
      lastMonth: 24_316,
      now: '2026-06-01T01:00:00Z',
      timeZone: 'America/New_York',
    },
    { clock: 'midnight on 1 June in Paris', lastMonth: 24_317, now: '2026-05-31T22:00:00Z', timeZone: 'Europe/Paris' },
  ])('should run an ongoing event to the month of the visitor when it is $clock', ({ lastMonth, now, timeZone }) => {
    vi.stubEnv('TZ', timeZone);
    const event = { id: 'job', ongoing: true, start: '2024-06-01T00:00:00.000Z', text: '', title: '' };

    const datedEvents = toDatedEvents([event], new Date(now));

    expect(datedEvents).toStrictEqual([{ event, period: { first: 24_293, isOngoing: true, last: lastMonth } }]);
  });
});

describe('toMonths', () => {
  it('should count both ends, from the last to the first', () => {
    expect(toMonths({ first: 1, last: 3 })).toStrictEqual([3, 2, 1]);
  });
});

describe('toStretches', () => {
  it('should keep two empty months, and cut where there are three', () => {
    const datedEvents = [dated('third', 12, 13), dated('second', 6, 8), dated('first', 1, 3)];

    expect(toStretches(datedEvents)).toStrictEqual([
      [13, 12],
      [8, 7, 6, 5, 4, 3, 2, 1],
    ]);
  });

  it('should cut from the number of empty months that the API asks for', () => {
    const datedEvents = [dated('second', 6, 8), dated('first', 1, 3)];

    expect(toStretches(datedEvents, 2)).toStrictEqual([
      [8, 7, 6],
      [3, 2, 1],
    ]);
  });

  it('should have no stretch when there is no event', () => {
    expect(toStretches([])).toStrictEqual([]);
  });
});

describe('toTimelineItems', () => {
  it('should make a card of three months, and a step of two', () => {
    const long = dated('long', 4, 6);
    const short = dated('short', 1, 2);

    const items = toTimelineItems([long, short], [[6, 5, 4, 3, 2, 1]]);

    expect(items).toStrictEqual([
      { dated: long, first: 4, id: 'long', isParallel: false, last: 6, type: 'card' },
      { first: 1, id: 'steps-short', last: 2, steps: [short], type: 'steps' },
    ]);
  });

  it('should make a card of an event that has just started when it is ongoing', () => {
    const job = {
      event: { id: 'job', start: '', text: '', title: '' },
      period: { first: 5, isOngoing: true, last: 5 },
    };

    const items = toTimelineItems([job], [[5]]);

    expect(items).toStrictEqual([{ dated: job, first: 5, id: 'job', isParallel: false, last: 5, type: 'card' }]);
  });

  it.each([
    { first: 3, isParallel: true, last: 12 },
    { first: 1, isParallel: false, last: 12 },
    { first: 6, isParallel: false, last: 13 },
  ])(
    'should set isParallel to $isParallel when an event runs from $first to $last beside one from 1 to 12',
    ({ first, isParallel, last }) => {
      const [item] = toTimelineItems([dated('mission', first, last), dated('job', 1, 12)], []);

      expect(item).toMatchObject({ id: 'mission', isParallel });
    },
  );

  it.each([
    { distance: 11, ids: ['steps-late-early'], start: 2 },
    { distance: 12, ids: ['steps-late', 'steps-early'], start: 1 },
  ])('should make the lists $ids when two steps start $distance months apart', ({ ids, start }) => {
    const steps = [dated('late', 13, 13), dated('early', start, start)];

    const items = toTimelineItems(steps, [[13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]]);

    expect(items.map(({ id }) => id)).toStrictEqual(ids);
  });

  it('should cut a list where the page skips some time', () => {
    const steps = [dated('third', 8, 8), dated('second', 3, 3), dated('first', 1, 1)];

    const items = toTimelineItems(steps, [[8], [3, 2, 1]]);

    expect(items.map(({ id }) => id)).toStrictEqual(['steps-third', 'steps-second-first']);
  });

  it('should run a list from its first to its last month', () => {
    const steps = [dated('third', 4, 5), dated('second', 3, 3), dated('first', 1, 2)];

    const items = toTimelineItems(steps, [[5, 4, 3, 2, 1]]);

    expect(items).toStrictEqual([{ first: 1, id: 'steps-third-second-first', last: 5, steps, type: 'steps' }]);
  });
});

describe('findHighlight', () => {
  const list: TimelineItem = {
    first: 1,
    id: 'list',
    last: 5,
    steps: [dated('second', 4, 5), dated('first', 1, 1)],
    type: 'steps',
  };

  it('should give the months of one step, not of its whole list', () => {
    expect(findHighlight([list], 'second')).toStrictEqual({ itemId: 'list', months: [5, 4] });
  });

  it('should find nothing when the visitor is on no event', () => {
    expect(findHighlight([list], null)).toBeUndefined();
  });
});
