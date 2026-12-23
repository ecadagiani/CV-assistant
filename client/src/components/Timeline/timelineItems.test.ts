import { describe, expect, it } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { toTimelineItems } from './timelineItems.ts';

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

/** The squares as `2012-02 work`, for the reader. */
const cellsOf = (item: ReturnType<typeof toTimelineItems>[number] | undefined) =>
  item?.cells.map(({ kind, month }) => {
    const text = `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`;
    return `${text} ${kind}`;
  });

const summary = (events: TimelineEvent[]) =>
  toTimelineItems(events, NOW).map((item) =>
    item.type === 'group' ? item.steps.map((step) => step.event.id) : `${item.type} ${item.id}`,
  );

describe('toTimelineItems', () => {
  it('gives one square to each month, both ends included, most recent first', () => {
    const [item] = toTimelineItems([event('2012-02 2013-03')], NOW);

    expect(item?.cells).toHaveLength(14);
    expect(cellsOf(item)?.at(0)).toBe('2013-03 work');
    expect(cellsOf(item)?.at(-1)).toBe('2012-02 work');
  });

  it('tells studies from work, and the current month of an ongoing event from the others', () => {
    const [ongoing, study] = toTimelineItems(
      [event('2010-01 2010-04', { kind: 'study' }), event('2013-04', { ongoing: true })],
      NOW,
    );

    expect(cellsOf(ongoing)).toStrictEqual(['2013-05 now', '2013-04 work']);
    expect(cellsOf(study)).toStrictEqual(['2010-04 study', '2010-03 study', '2010-02 study', '2010-01 study']);
  });

  it('puts position 1 in the first column, and the others in the second one', () => {
    const items = toTimelineItems(
      [0, 1, 2].map((timelinePosition) =>
        event(`201${timelinePosition}-01 201${timelinePosition}-06`, { timelinePosition }),
      ),
      NOW,
    );

    expect(items.map(({ id, lane }) => `${id} ${lane}`)).toStrictEqual([
      '2012-01 2012-06 side',
      '2011-01 2011-06 main',
      '2010-01 2010-06 side',
    ]);
  });

  it('says that an event runs in parallel when a longer one covers it, whatever their columns', () => {
    const isParallel = (events: TimelineEvent[]) =>
      toTimelineItems(events, NOW).map((item) => item.type === 'period' && item.isParallel);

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
    ).toStrictEqual(['period 2013-05', 'period 2010-06 2010-08', 'step 2010-01 2010-02']);
  });

  it('gathers four close steps, and not three', () => {
    const steps = [event('2010-01'), event('2010-12'), event('2011-06 2011-07'), event('2011-09')];

    expect(summary(steps)).toStrictEqual([['2011-09', '2011-06 2011-07', '2010-12', '2010-01']]);
    expect(summary(steps.slice(1))).toStrictEqual(['step 2011-09', 'step 2011-06 2011-07', 'step 2010-12']);
  });

  it('gathers no step that is a year from the next one', () => {
    const steps = ['2010-01', '2011-01', '2011-02', '2011-03', '2011-04'].map((month) => event(month));

    expect(summary(steps)).toStrictEqual([['2011-04', '2011-03', '2011-02', '2011-01'], 'step 2010-01']);
  });

  it('gives a group one square for each month of its steps, and none in between', () => {
    const steps = [
      event('2010-01 2010-02', { kind: 'study' }),
      event('2010-02', { id: 'same month' }),
      event('2010-06'),
      event('2010-08', { timelinePosition: 1 }),
    ];
    const [group] = toTimelineItems(steps, NOW);

    expect(cellsOf(group)?.map((cell) => cell.split(' ')[0])).toStrictEqual([
      '2010-08',
      '2010-06',
      '2010-02',
      '2010-01',
    ]);
    expect(group?.lane).toBe('side');
  });

  it('has nothing to draw without an event', () => {
    expect(toTimelineItems([], NOW)).toStrictEqual([]);
  });
});
