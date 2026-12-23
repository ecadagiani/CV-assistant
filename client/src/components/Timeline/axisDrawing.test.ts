import { describe, expect, it } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from '../../../test/helpers/denseTimeline.ts';
import { AXIS_SIZES, axisWidth, toLines, toSquares, toYears } from './axisDrawing.ts';
import { layoutTimeline, toStretches } from './layoutTimeline.ts';
import { toTimelineItems } from './timelineItems.ts';

const NOW = new Date(2013, 4, 20);

const event = (id: string, start: string, end?: string, rest: Partial<TimelineEvent> = {}): TimelineEvent => ({
  end: end && `${end}-01T00:00:00.000Z`,
  id,
  start: `${start}-01T00:00:00.000Z`,
  text: '',
  timelinePosition: 1,
  title: '',
  ...rest,
});

function draw(events: TimelineEvent[], { cardHeight = 142, now = NOW, size = AXIS_SIZES.wide } = {}) {
  const items = toTimelineItems(events, now);
  const sizes = new Map(items.map(({ id }) => [id, { dateMiddle: 23, height: cardHeight }]));
  const layout = layoutTimeline(items, toStretches(items), sizes);
  return {
    layout,
    lines: toLines(items, layout, size),
    squaresOf: (id: string) =>
      items.filter((item) => item.id === id).flatMap((item) => toSquares(item, items, layout, size)),
  };
}

describe('toSquares', () => {
  it('draws a square for each month, both ends included', () => {
    const { layout, squaresOf } = draw([event('job', '2012-02', '2013-03')]);
    const squares = squaresOf('job');

    expect(squares).toHaveLength(14);
    expect(squares[0]).toStrictEqual({
      height: 10,
      kind: 'work',
      width: 10,
      x: 0,
      y: layout.monthTops.get(2013 * 12 + 2),
    });
  });

  it('cuts a square in halves in the month that two events of a column share, and only there', () => {
    const { squaresOf } = draw([event('first', '2012-01', '2012-06'), event('second', '2012-06', '2012-12')]);
    const [shared, ...others] = squaresOf('first');
    const lastOfSecond = squaresOf('second').at(-1);

    expect([shared?.height, lastOfSecond?.height]).toStrictEqual([4, 4]);
    expect(others.map(({ height }) => height)).toStrictEqual([10, 10, 10, 10, 10]);
    // one above the other, with a gap of 2 px
    expect(Math.abs((shared?.y ?? 0) - (lastOfSecond?.y ?? 0))).toBe(6);
  });

  it('keeps whole squares side by side when the events are in two columns', () => {
    const { squaresOf } = draw([
      event('main', '2012-01', '2012-06'),
      event('side', '2012-06', '2012-12', { timelinePosition: 0 }),
    ]);
    const [shared] = squaresOf('main');
    const besideIt = squaresOf('side').at(-1);

    expect(shared).toMatchObject({ height: 10, y: besideIt?.y });
    expect(besideIt?.x).toBeGreaterThan(10);
  });

  it('thins an ongoing event out over the current month', () => {
    const squares = draw([event('mission', '2013-04', undefined, { ongoing: true })]).squaresOf('mission');

    expect(squares.map(({ kind, width }) => `${kind} ${width}`)).toStrictEqual([
      'work 6',
      'work 4',
      'work 2',
      'now 10',
      'work 10',
    ]);
    const [closest, , farthest, current] = squares;
    expect(farthest?.y).toBeLessThan(closest?.y ?? 0);
    expect(closest?.y).toBeLessThan(current?.y ?? 0);
  });
});

describe('toLines', () => {
  it('goes straight to a card that stands in front of its square', () => {
    const { layout, lines } = draw([event('job', '2012-02', '2013-03')]);
    const [card] = layout.cards;

    expect(lines).toStrictEqual([{ id: 'job', path: `M12 ${(card?.portY ?? 0) + 0.5}H${axisWidth(AXIS_SIZES.wide)}` }]);
  });

  it.each(Object.entries(AXIS_SIZES))(
    'never crosses two lines, between the squares and the cards, on a %s page',
    (_, size) => {
      // cards high enough for three lines to go down side by side
      const { layout, lines } = draw(DENSE_TIMELINE, { cardHeight: 190, now: DENSE_TIMELINE_NOW, size });
      const detours = lines.flatMap(({ path }) => {
        const match = /^M[\d.]+ ([\d.]+)H([\d.]+)V([\d.]+)H/.exec(path);
        return match ? [{ from: Number(match[1]), to: Number(match[3]), x: Number(match[2]) }] : [];
      });

      expect(new Set(detours.map(({ x }) => x)).size).toBe(3);
      for (const { x } of detours) {
        expect(x).toBeGreaterThan(axisWidth(size) - size.linkWidth);
        expect(x).toBeLessThan(axisWidth(size));
      }
      // two lines that go down at the same height: the lower one is further from the cards
      for (const [index, line] of detours.entries()) {
        for (const lower of detours.slice(index + 1).filter(({ from }) => from < line.to)) {
          expect(lower.x).toBeLessThan(line.x);
        }
      }
      expect(layout.cards).toHaveLength(lines.length);
    },
  );

  it('draws no line that goes down when they would merge, on a phone with a large font', () => {
    const isDetour = ({ path }: { path: string }) => path.includes('V');
    const large = { cardHeight: 240, now: DENSE_TIMELINE_NOW };
    const wide = draw(DENSE_TIMELINE, large).lines;
    const phone = draw(DENSE_TIMELINE, { ...large, size: AXIS_SIZES.phone }).lines;

    expect(wide.filter(isDetour).length).toBeGreaterThan(10);
    // the cards in front of their squares keep their line
    expect(phone.map(({ id }) => id)).toStrictEqual(wide.filter((line) => !isDetour(line)).map(({ id }) => id));
    expect(phone.some(isDetour)).toBe(false);
  });
});

describe('toYears', () => {
  it.each([
    ['small', 142, 5],
    ['large', 300, 7],
  ])(
    'puts each year in front of the middle of its most recent month, when the squares are %s',
    (_, cardHeight, half) => {
      const { layout } = draw([event('first', '2010-11', '2011-10'), event('second', '2011-11', '2012-02')], {
        cardHeight,
      });
      const middleOf = (month: number) => (layout.monthTops.get(month) ?? NaN) + half;

      expect(toYears(layout)).toStrictEqual([
        { y: middleOf(2012 * 12 + 1), year: 2012 },
        { y: middleOf(2011 * 12 + 11), year: 2011 },
        { y: middleOf(2010 * 12 + 11), year: 2010 },
      ]);
    },
  );
});
