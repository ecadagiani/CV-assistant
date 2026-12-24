import { describe, expect, it } from 'vitest';

import { careersWithout, layOut, monthOf, months } from '../../../test/helpers/careers.ts';
import { middleOf, toYears } from './layoutTimeline.ts';
import { longestDetour } from './placeItems.ts';

const GAP = 14;

describe('the layout of any career', () => {
  it('gives each item one place, with a bracket from its last to its first month and a line to its date', () => {
    const isTied = ({ items, layout, sizes }: ReturnType<typeof layOut>) =>
      layout.items.length === items.length &&
      items.every(({ first, id, last }) => {
        const placed = layout.items.find((item) => item.id === id);
        return (
          placed?.newestY === middleOf(layout, last) &&
          placed.oldestY === middleOf(layout, first) &&
          placed.lineY === placed.top + (sizes.get(id)?.dateMiddle ?? NaN)
        );
      });

    expect(careersWithout(isTied)).toStrictEqual([]);
  });

  it('puts no item over another one, nor higher than its last month', () => {
    const isClear = ({ layout: { height, items } }: ReturnType<typeof layOut>) => {
      const bottomOf = (item: (typeof items)[number] | undefined) => (item ? item.top + item.height : -GAP);
      return (
        items.every((item, index) => item.top >= bottomOf(items[index - 1]) + GAP && item.lineY >= item.newestY) &&
        bottomOf(items.at(-1)) <= height
      );
    };

    expect(careersWithout(isClear)).toStrictEqual([]);
  });

  it('is as high as its squares', () => {
    const isWhole = ({ layout: { cellSize, height, monthTops } }: ReturnType<typeof layOut>) =>
      Math.max(...monthTops.values()) + cellSize <= height;

    expect(careersWithout(isWhole)).toStrictEqual([]);
  });

  it('gives every month the same height, one under the other, except around a skipped time', () => {
    const isRegular = ({ layout: { monthTops, pitch, skipTops } }: ReturnType<typeof layOut>) => {
      const tops = [...monthTops.values()];
      const steps = tops.slice(1).map((top, index) => top - (tops[index] ?? NaN));
      return steps.every((step) => step >= pitch) && steps.filter((step) => step > pitch).length === skipTops.length;
    };

    expect(careersWithout(isRegular)).toStrictEqual([]);
  });
});

describe('layoutTimeline', () => {
  const order = ({ layout }: ReturnType<typeof layOut>) => layout.items.map(({ id }) => id);

  it('takes the smallest months when the items have the room they need', () => {
    const { layout } = layOut([months(0, 24), months(24, 24)]);
    expect(layout.pitch).toBe(14);
    expect(layout.items.map(({ lineY, newestY }) => lineY - newestY)).toStrictEqual([0, 0]);
  });

  it('grows the months until every item is within 48 px of its own, and no more', () => {
    const { layout } = layOut(Array.from({ length: 5 }, (_, index) => months(index * 8, 8)));
    // the last card would be 78 px under its months with a height of 14
    expect(layout.pitch).toBe(15);
    expect(longestDetour(layout.items)).toBe(39);
  });

  it.each([
    ['takes months that leave an item 44 px under its own', [months(0, 4), months(4, 4)], 16, 44],
    [
      'takes months that leave an item 46 px under its own',
      [0, 1, 2, 3, 4].map((index) => months(index * 7, 7)),
      17,
      46,
    ],
    // with a height of 15, the second item of the first career would be 51 px under its months
  ])('%s, and not 51 px', (_, events, pitch, detour) => {
    const { layout } = layOut(events);
    expect(layout.pitch).toBe(pitch);
    expect(longestDetour(layout.items)).toBe(detour);
  });

  it('takes the height that keeps the items the nearest when none keeps them within 48 px', () => {
    const { layout } = layOut(Array.from({ length: 5 }, (_, index) => months(index * 3, 3)));
    expect(layout.pitch).toBe(18);
    expect(longestDetour(layout.items)).toBe(372);
  });

  it.each([
    ['ends one month before it', 37],
    ['ends three months before it', 39],
  ])('puts a long event under a shorter one that %s, in front of its own months', (_, nbMonths) => {
    const laidOut = layOut([months(0, nbMonths), months(30, 6)]);
    expect(order(laidOut)).toStrictEqual(['30+6', `0+${nbMonths}`]);
    expect(longestDetour(laidOut.layout.items)).toBe(0);
  });

  it('moves an item down along its months until its line passes under the bracket of a shorter one', () => {
    const { items } = layOut([months(0, 40), months(27, 13)]).layout;
    const [short, long] = items;
    // right under the first card, 12 px higher, the line would go through the bracket
    expect(long?.lineY).toBe((short?.oldestY ?? NaN) + 4);
    expect(long?.top).toBe((short?.top ?? NaN) + (short?.height ?? NaN) + GAP + 16);
  });

  it('leaves room over an ongoing event for the squares that thin out', () => {
    const { layout } = layOut([months(280, 1, { ongoing: true })]);
    expect(Math.min(...layout.monthTops.values())).toBe(3 * layout.pitch);
  });

  it('makes a skipped time as high as the items over it need', () => {
    const { layout } = layOut([months(0, 3), months(200, 3), months(203, 3)]);
    const oldest = layout.items.at(-1);

    expect(layout.skipTops).toHaveLength(1);
    expect(oldest?.lineY).toBe(oldest?.newestY);
  });

  it('stands empty without an event', () => {
    expect(layOut([]).layout).toMatchObject({ height: 0, items: [] });
  });
});

describe('toYears', () => {
  it('gives each year once, in front of its most recent month', () => {
    const { layout } = layOut([months(10, 5)]);
    expect(toYears(layout)).toStrictEqual([
      { y: middleOf(layout, monthOf(14)), year: 2001 },
      { y: middleOf(layout, monthOf(11)), year: 2000 },
    ]);
  });
});
