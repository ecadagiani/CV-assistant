import { describe, expect, it } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { toDatedEvents, toMonths, toStretches, toTimelineItems } from './timelineItems.ts';

const NOW = new Date(2013, 4, 20);

/** An event of these months, both included, such as `2012-02 2012-07`, or `2012-02` for a single date. */
const event = (months: string, rest: Partial<TimelineEvent> = {}): TimelineEvent => {
  const [start = '', end] = months.split(' ');
  return {
    end: end && `${end}-01T00:00:00.000Z`,
    id: months,
    start: `${start}-01T00:00:00.000Z`,
    text: '',
    timelinePosition: 1,
    title: months,
    ...rest,
  };
};

const toItems = (events: TimelineEvent[]) => {
  const datedEvents = toDatedEvents(events, NOW);
  return toTimelineItems(datedEvents, toStretches(datedEvents));
};

/** The id of a period, and the ids of the steps of a list. */
const summary = (events: TimelineEvent[]) =>
  toItems(events).map((item) => (item.type === 'steps' ? item.steps.map((step) => step.event.id) : item.id));

describe('toDatedEvents', () => {
  it('starts with the most recent event', () => {
    const ids = (events: TimelineEvent[]) => toDatedEvents(events, NOW).map((dated) => dated.event.id);
    expect(ids([event('2010-01 2012-01'), event('2011-01'), event('2010-01 2010-06')])).toStrictEqual([
      '2011-01',
      '2010-01 2012-01',
      '2010-01 2010-06',
    ]);
  });
});

describe('toMonths', () => {
  it('counts both ends, most recent first', () => {
    const [dated] = toDatedEvents([event('2012-11 2013-02')], NOW);
    expect(dated && toMonths(dated.period)).toStrictEqual([1, 0, -1, -2].map((month) => 2013 * 12 + month));
  });
});

describe('toStretches', () => {
  const lengths = (events: TimelineEvent[], skipMinLength?: number) =>
    toStretches(toDatedEvents(events, NOW), skipMinLength).map((months) => months.length);

  it('keeps a short time without any event, and cuts at a long one', () => {
    // two months, then three, without any event
    const events = [event('2010-01 2010-03'), event('2010-06 2010-08'), event('2010-12 2011-02')];
    expect(lengths(events)).toStrictEqual([3, 8]);
  });

  it('cuts from the length that the API asks for', () => {
    const events = [event('2010-01 2010-03'), event('2010-06 2010-08')];
    expect(lengths(events, 2)).toStrictEqual([3, 3]);
    expect(lengths(events, 3)).toStrictEqual([8]);
  });
});

describe('toTimelineItems', () => {
  it('says that an event runs in parallel when a longer one covers it', () => {
    const isParallel = (events: TimelineEvent[]) =>
      toItems(events).map((item) => item.type === 'period' && item.isParallel);

    expect(isParallel([event('2010-01 2010-12'), event('2010-03 2010-12')])).toStrictEqual([true, false]);
    expect(isParallel([event('2010-01', { ongoing: true }), event('2013-01 2013-04')])).toStrictEqual([true, false]);
    // neither the same months, nor a part of them
    expect(isParallel([event('2010-01 2010-12'), event('2010-01 2010-12', { id: 'twin' })])).toStrictEqual([
      false,
      false,
    ]);
    expect(isParallel([event('2010-01 2010-12'), event('2010-06 2011-01')])).toStrictEqual([false, false]);
  });

  it('makes a step of one or two months, but not of an event that has just started and goes on', () => {
    expect(
      summary([event('2010-01 2010-02'), event('2010-06 2010-08'), event('2013-05', { ongoing: true })]),
    ).toStrictEqual(['2013-05', '2010-06 2010-08', ['2010-01 2010-02']]);
  });

  it('lists the steps that are less than a year from each other, most recent first', () => {
    const around = event('2009-01 2012-12');
    const steps = ['2010-01', '2011-01', '2011-02', '2011-12'].map((month) => event(month));
    expect(summary([around, ...steps])).toStrictEqual([around.id, ['2011-12', '2011-02', '2011-01'], ['2010-01']]);
  });

  it('cuts a list where the page skips some time', () => {
    expect(summary([event('2010-01'), event('2010-03'), event('2010-08')])).toStrictEqual([
      ['2010-08'],
      ['2010-03', '2010-01'],
    ]);
  });

  it('spans a list from its first to its last month', () => {
    const [list] = toItems([event('2010-01 2010-02'), event('2010-03'), event('2010-04 2010-05')]);
    expect(list && toMonths(list)).toHaveLength(5);
  });

  it('has nothing to draw without an event', () => {
    expect(toItems([])).toStrictEqual([]);
  });
});
