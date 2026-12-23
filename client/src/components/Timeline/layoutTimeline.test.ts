import { describe, expect, it } from 'vitest';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { TimelineLayout } from './layoutTimeline.ts';
import type { CardSize, PlacedCard } from './placeCards.ts';
import type { TimelineItem } from './timelineItems.ts';

import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from '../../../test/helpers/denseTimeline.ts';
import { layoutTimeline, toStretches } from './layoutTimeline.ts';
import { longestDetour } from './placeCards.ts';
import { toTimelineItems } from './timelineItems.ts';

const NOW = new Date(2025, 4, 20);
const GAP = 14;

/** The months from 2000-01, as dates of the API. */
const dateOf = (month: number) => new Date(Date.UTC(2000, month)).toISOString();

/** An event of `nbMonths` months from the month `start`, counted from 2000-01. */
const event = (start: number, nbMonths: number, rest: Partial<TimelineEvent> = {}): TimelineEvent => ({
  end: nbMonths > 1 ? dateOf(start + nbMonths - 1) : undefined,
  id: `${start}+${nbMonths}`,
  start: dateOf(start),
  text: '',
  timelinePosition: 1,
  title: '',
  ...rest,
});

/** In the second column. */
const BESIDE = { timelinePosition: 0 };

/** The sizes of the real cards: a step has a date and a title, the others all their lines. */
const sizeOf = ({ type }: TimelineItem): CardSize =>
  type === 'step' ? { dateMiddle: 20, height: 66 } : { dateMiddle: 23, height: 142 };

function layOut(events: readonly TimelineEvent[], { now = NOW, skipMinLength = 3 } = {}) {
  const items = toTimelineItems(events, now);
  const sizes = new Map(items.map((item) => [item.id, sizeOf(item)]));
  return { items, layout: layoutTimeline(items, toStretches(items, skipMinLength), sizes), sizes };
}

/** The month whose square the line of a card leaves, by its middle. */
const portOf = ({ cellSize, monthTops }: TimelineLayout, card: PlacedCard | undefined) =>
  [...monthTops].find(([, top]) => top + Math.floor(cellSize / 2) === card?.portY)?.[0];

/** Numbers that look random, the same ones at each run. */
function* numbersFrom(seed: number): Generator<number, never> {
  let state = seed;
  for (;;) {
    state = (state * 48271) % 2147483647;
    yield state / 2147483647;
  }
}

/** A career of random events: long and short ones, close and far, in both columns, some of them at the same time. */
function randomEvents(seed: number): TimelineEvent[] {
  const numbers = numbersFrom(seed);
  const upTo = (max: number) => Math.floor(numbers.next().value * max);
  let month = 0;
  const events = Array.from({ length: 3 + upTo(28) }, (_, index) => {
    month += upTo(4) === 0 ? upTo(30) : upTo(6);
    const nbMonths = upTo(2) === 0 ? 1 + upTo(2) : 1 + upTo(26);
    return event(month, nbMonths, { id: String(index), timelinePosition: upTo(3) });
  });
  return upTo(2) ? [...events, event(290 + upTo(10), 1, { id: 'now', ongoing: true })] : events;
}

describe('toStretches', () => {
  const lengths = (events: TimelineEvent[], skipMinLength?: number) =>
    toStretches(toTimelineItems(events, NOW), skipMinLength).map((months) => months.length);

  it('keeps a short time without any event, and cuts at a long one', () => {
    // two months, then three, without any event
    expect(lengths([event(0, 3), event(5, 3), event(11, 3)])).toStrictEqual([3, 8]);
  });

  it('cuts from the length that the API asks for', () => {
    expect(lengths([event(0, 3), event(5, 3)], 2)).toStrictEqual([3, 3]);
    expect(lengths([event(0, 3), event(5, 3)], 3)).toStrictEqual([8]);
  });
});

/** The dense career, then random ones. */
const CAREERS = [DENSE_TIMELINE, ...Array.from({ length: 200 }, (_, index) => randomEvents(index + 1))].map((events) =>
  layOut(events, { now: DENSE_TIMELINE_NOW }),
);

/** The careers whose layout breaks a rule, by their index: 0 is the dense one, and the others the seeds of randomEvents. */
const careersWithout = (isRight: (career: (typeof CAREERS)[number]) => boolean) =>
  CAREERS.flatMap((career, index) => (isRight(career) ? [] : [index]));

describe('the layout of any career', () => {
  it('gives each item one card, tied to the middle of the square of one of its months', () => {
    const isTied = ({ items, layout }: (typeof CAREERS)[number]) =>
      layout.cards.length === items.length &&
      items.every(({ cells, id }) => {
        const port = portOf(
          layout,
          layout.cards.find((card) => card.id === id),
        );
        return cells.some(({ month }) => month === port);
      });

    expect(careersWithout(isTied)).toStrictEqual([]);
  });

  it('puts no card over another one, nor over the port of its line', () => {
    const isClear = ({ layout: { cards, height }, sizes }: (typeof CAREERS)[number]) => {
      const bottomOf = (card: (typeof cards)[number] | undefined) =>
        card ? card.top + (sizes.get(card.id)?.height ?? 0) : -GAP;
      return (
        bottomOf(cards.at(-1)) <= height &&
        cards.every(
          (card, index) =>
            card.top >= bottomOf(cards[index - 1]) + GAP &&
            card.dateY === card.top + (sizes.get(card.id)?.dateMiddle ?? NaN) &&
            card.dateY >= card.portY,
        )
      );
    };

    expect(careersWithout(isClear)).toStrictEqual([]);
  });

  it('keeps the cards in the order of their ports: no line crosses another', () => {
    expect(
      careersWithout(({ layout: { cards } }) =>
        cards.every(({ portY }, index) => portY >= (cards[index - 1]?.portY ?? -Infinity)),
      ),
    ).toStrictEqual([]);
  });

  it('gives every month the same height, one under the other, except around a skipped time', () => {
    const isRegular = ({ layout: { monthTops, pitch, skipTops } }: (typeof CAREERS)[number]) => {
      const tops = [...monthTops.values()];
      const steps = tops.slice(1).map((top, index) => top - (tops[index] ?? NaN));
      return steps.every((step) => step >= pitch) && steps.filter((step) => step > pitch).length === skipTops.length;
    };

    expect(careersWithout(isRegular)).toStrictEqual([]);
  });
});

describe('layoutTimeline', () => {
  /** How far each card is from its port, by the id of its event. */
  const detours = ({ cards }: ReturnType<typeof layoutTimeline>) =>
    Object.fromEntries(cards.map(({ dateY, id, portY }) => [id, dateY - portY]));

  it('takes the smallest months when the cards have the room they need', () => {
    const { layout } = layOut([event(0, 24), event(24, 24)]);
    expect(layout.pitch).toBe(12);
    expect(detours(layout)).toStrictEqual({ '0+24': 0, '24+24': 0 });
  });

  it('grows the months until the cards are within 64 px of them, and no more', () => {
    const { layout } = layOut(Array.from({ length: 7 }, (_, index) => event(index * 10, 10)));
    // the last card would be 108 px from its months with a height of 12, and in front of them with 16
    expect(layout.pitch).toBe(13);
    expect(longestDetour(layout.cards)).toBe(39);
  });

  it('takes the height of the months that keeps the cards the nearest when none keeps them within 64 px', () => {
    const { layout } = layOut([event(31, 4), event(23, 21), event(33, 16, BESIDE), event(32, 13, BESIDE)]);
    // 158 px with the height below, 200 px with the one above
    expect(layout.pitch).toBe(15);
    expect(longestDetour(layout.cards)).toBe(147);
  });

  it('takes the shortest detours in total when two orders of the cards have the same longest one', () => {
    const { layout } = layOut([event(26, 9), event(16, 21, BESIDE), event(12, 15)]);
    // in the other order, 0 px for 16+21, 48 px for 26+9 and 24 px for 12+15
    expect(detours(layout)).toStrictEqual({ '12+15': 48, '16+21': 0, '26+9': 0 });
  });

  it('puts the card of a short event before the one of a longer event that starts a little higher', () => {
    const { layout } = layOut([event(60, 25), event(20, 21), event(38, 1, BESIDE)]);

    expect(layout.cards.map(({ id }) => id)).toStrictEqual(['60+25', '38+1', '20+21']);
    expect(detours(layout)).toStrictEqual({ '20+21': 0, '38+1': 0, '60+25': 0 });
  });

  it.each([
    ['ends one month before it', 37],
    ['ends three months before it', 39],
  ])('puts the card of a long event under the one of a shorter event that %s', (_, nbMonths) => {
    const long = event(0, nbMonths);
    const beside = event(30, 6, BESIDE);
    const { layout } = layOut([long, beside]);

    expect(layout.cards.map(({ id }) => id)).toStrictEqual([beside.id, long.id]);
    expect(detours(layout)).toStrictEqual({ [beside.id]: 0, [long.id]: 0 });
  });

  it('ties a card to a month without a square of the other column in front of it, even a little further', () => {
    const { layout } = layOut([event(52, 9, BESIDE), event(20, 32), event(0, 49, BESIDE)]);
    const card = layout.cards.find(({ id }) => id === '20+32');

    // two months under it is the one in front of its date
    expect(portOf(layout, card)).toBe(2000 * 12 + 49);
    expect(card && card.dateY - card.portY).toBe(2 * layout.pitch);
  });

  it.each([
    ['over the one of the card above', [event(14, 3, BESIDE), event(14, 9), event(14, 5)]],
    [
      'under all those of a card that waits',
      [event(31, 4), event(23, 21), event(33, 16, BESIDE), event(32, 13, BESIDE)],
    ],
  ])('ties a card to no month %s, even when it is the nearest: the lines would cross', (_, events) => {
    const ports = layOut(events).layout.cards.map(({ portY }) => portY);
    expect(ports).toStrictEqual(ports.toSorted((a, b) => a - b));
  });

  it('ties a card to no month that two events of the column share, unless they share them all', () => {
    const { layout } = layOut([event(0, 7), event(6, 7)]);
    const [upper, lower] = layout.cards;
    expect((portOf(layout, upper) ?? 0) - (portOf(layout, lower) ?? 0)).toBeGreaterThan(1);

    expect(layOut([event(0, 3), event(0, 3, { id: 'twin' })]).layout.cards).toHaveLength(2);
  });

  it('leaves room over an ongoing event for the squares that thin out', () => {
    const { layout } = layOut([event(280, 1, { ongoing: true })]);
    expect(Math.min(...layout.monthTops.values())).toBe(3 * layout.pitch);
  });

  it('makes a skipped time as high as the cards over it need', () => {
    const { layout } = layOut([event(0, 1), event(200, 1), event(202, 1)]);
    const [, , oldest] = layout.cards;

    expect(layout.skipTops).toHaveLength(1);
    expect(oldest?.dateY).toBe(oldest?.portY);
  });

  it('gives one card to a group whose steps are apart, in front of the most recent ones', () => {
    const { items, layout } = layOut([0, 8, 16, 24, 32].map((start) => event(start, 1)));

    expect(items).toHaveLength(1);
    expect(layout.skipTops).toHaveLength(4);
    const [card] = layout.cards;
    expect(card?.dateY).toBe(card?.portY);
    expect(portOf(layout, card)).toBe(items[0]?.cells[0]?.month);
  });

  it('stands empty without an event', () => {
    expect(layOut([]).layout).toMatchObject({ cards: [], height: 0 });
  });
});
