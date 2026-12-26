/**
 * Small careers and where they stand. A month is a plain number here: the highest one is the most recent. It takes
 * 14 px at least, and the middle of its square is then 6 px under its top. Two cards are 14 px apart.
 */
import { describe, expect, it } from 'vitest';

import { layoutTimeline, toThinningSquares, toYears } from './layoutTimeline';

const CARD = { dateMiddle: 10, height: 40 };
const SIZES = new Map([
  ['first', CARD],
  ['long', CARD],
  ['second', CARD],
  ['short', CARD],
  ['third', CARD],
]);

describe('layoutTimeline', () => {
  it('should take no room when there is no event', () => {
    const layout = layoutTimeline({ isOngoing: false, items: [], sizes: SIZES, stretches: [] });

    expect(layout).toStrictEqual({
      cellSize: 12,
      height: 0,
      items: [],
      monthTops: new Map(),
      pitch: 14,
      skipTops: [],
    });
  });

  it('should put the date of an event level with its last month when it is alone', () => {
    const items = [{ first: 1, id: 'first', last: 3 }];

    const layout = layoutTimeline({ isOngoing: false, items, sizes: SIZES, stretches: [[3, 2, 1]] });

    expect(layout).toStrictEqual({
      cellSize: 12,
      height: 44,
      items: [{ ...CARD, id: 'first', lineY: 10, newestY: 10, oldestY: 38, top: 0 }],
      monthTops: new Map([
        [1, 32],
        [2, 18],
        [3, 4],
      ]),
      pitch: 14,
      skipTops: [],
    });
  });

  it('should put the shorter event first when two of them end together', () => {
    const items = [
      { first: 1, id: 'long', last: 3 },
      { first: 2, id: 'short', last: 3 },
    ];

    const layout = layoutTimeline({ isOngoing: false, items, sizes: SIZES, stretches: [[3, 2, 1]] });

    expect(layout.items).toStrictEqual([
      { ...CARD, id: 'short', lineY: 10, newestY: 10, oldestY: 24, top: 0 },
      { ...CARD, id: 'long', lineY: 64, newestY: 10, oldestY: 38, top: 54 },
    ]);
  });

  it('should stack the events 14 px apart when they follow each other', () => {
    const items = [
      { first: 5, id: 'third', last: 6 },
      { first: 3, id: 'second', last: 4 },
      { first: 1, id: 'first', last: 2 },
    ];

    const layout = layoutTimeline({ isOngoing: false, items, sizes: SIZES, stretches: [[6, 5, 4, 3, 2, 1]] });

    expect(layout.items).toStrictEqual([
      { ...CARD, id: 'third', lineY: 10, newestY: 10, oldestY: 24, top: 0 },
      { ...CARD, id: 'second', lineY: 64, newestY: 38, oldestY: 52, top: 54 },
      { ...CARD, id: 'first', lineY: 118, newestY: 66, oldestY: 80, top: 108 },
    ]);
  });

  it('should leave room for three squares above the current month when the career is ongoing', () => {
    const items = [{ first: 1, id: 'first', last: 2 }];

    const layout = layoutTimeline({ isOngoing: true, items, sizes: SIZES, stretches: [[2, 1]] });

    expect(layout).toStrictEqual({
      cellSize: 12,
      height: 78,
      items: [{ ...CARD, id: 'first', lineY: 48, newestY: 48, oldestY: 62, top: 38 }],
      monthTops: new Map([
        [1, 56],
        [2, 42],
      ]),
      pitch: 14,
      skipTops: [],
    });
  });

  it('should put a long event under a shorter one when both then stay level with their own months', () => {
    const items = [
      { first: 1, id: 'long', last: 8 },
      { first: 6, id: 'short', last: 7 },
    ];

    const layout = layoutTimeline({ isOngoing: false, items, sizes: SIZES, stretches: [[8, 7, 6, 5, 4, 3, 2, 1]] });

    expect(layout.items).toStrictEqual([
      { ...CARD, id: 'short', lineY: 24, newestY: 24, oldestY: 38, top: 14 },
      { ...CARD, id: 'long', lineY: 78, newestY: 10, oldestY: 108, top: 68 },
    ]);
  });

  it('should lower an event until its line clears a shorter bracket when it would go through it', () => {
    const items = [
      { first: 1, id: 'long', last: 10 },
      { first: 6, id: 'short', last: 10 },
    ];
    const stretches = [[10, 9, 8, 7, 6, 5, 4, 3, 2, 1]];

    const layout = layoutTimeline({ isOngoing: false, items, sizes: SIZES, stretches });

    // right under the short card, the line would be at 64, on a bracket that ends at 66
    expect(layout.items).toStrictEqual([
      { ...CARD, id: 'short', lineY: 10, newestY: 10, oldestY: 66, top: 0 },
      { ...CARD, id: 'long', lineY: 70, newestY: 10, oldestY: 136, top: 60 },
    ]);
  });

  it('should leave 32 px to a skipped time when the card above it needs no more', () => {
    const items = [
      { first: 8, id: 'second', last: 9 },
      { first: 1, id: 'first', last: 2 },
    ];
    const stretches = [
      [9, 8],
      [2, 1],
    ];

    const layout = layoutTimeline({ isOngoing: false, items, sizes: SIZES, stretches });

    expect(layout.skipTops).toStrictEqual([32]);
    expect(layout.monthTops.get(2)).toBe(64); // the first month under it
  });

  it('should stretch a skipped time when the card above it needs the room', () => {
    const items = [
      { first: 8, id: 'tall', last: 9 },
      { first: 1, id: 'first', last: 2 },
    ];
    const sizes = new Map([...SIZES, ['tall', { dateMiddle: 10, height: 100 }]]);
    const stretches = [
      [9, 8],
      [2, 1],
    ];

    const layout = layoutTimeline({ isOngoing: false, items, sizes, stretches });

    expect(layout).toStrictEqual({
      cellSize: 12,
      height: 154,
      items: [
        { dateMiddle: 10, height: 100, id: 'tall', lineY: 10, newestY: 10, oldestY: 24, top: 0 },
        { ...CARD, id: 'first', lineY: 124, newestY: 124, oldestY: 138, top: 114 },
      ],
      monthTops: new Map([
        [1, 132],
        [2, 118],
        [8, 18],
        [9, 4],
      ]),
      pitch: 14,
      skipTops: [32],
    });
  });

  // months grow, 18 px at most, until the date of the lower card, `lineY`, is 48 px or less below its month, `oldestY`
  it.each([
    { height: 48, lineY: 72, oldestY: 24, pitch: 14 },
    { height: 49, lineY: 73, oldestY: 25, pitch: 15 },
    { height: 100, lineY: 124, oldestY: 28, pitch: 18 },
  ])('should give $pitch px to a month when a card is $height px tall', ({ height, lineY, oldestY, pitch }) => {
    const items = [
      { first: 2, id: 'upper', last: 2 },
      { first: 1, id: 'lower', last: 1 },
    ];
    const sizes = new Map([
      ['lower', { dateMiddle: 10, height }],
      ['upper', { dateMiddle: 10, height }],
    ]);

    const layout = layoutTimeline({ isOngoing: false, items, sizes, stretches: [[2, 1]] });

    expect(layout).toMatchObject({ items: [{ id: 'upper' }, { id: 'lower', lineY, oldestY }], pitch });
  });
});

describe('toYears', () => {
  it('should write each year level with its last month', () => {
    // from February 2001 to November 2000
    const stretches = [[24_013, 24_012, 24_011, 24_010]];
    const layout = layoutTimeline({ isOngoing: false, items: [], sizes: SIZES, stretches });

    const years = toYears(layout);

    expect(years).toStrictEqual([
      { y: 6, year: 2001 }, // level with February
      { y: 34, year: 2000 }, // level with December, two months lower
    ]);
  });
});

describe('toThinningSquares', () => {
  it('should put smaller and smaller squares above the current month', () => {
    const squares = toThinningSquares({ cellSize: 12, monthTops: new Map([[1, 42]]), pitch: 14 });

    // each in the middle of a cell of 12 px: the cells start at 28, 14 and 0
    expect(squares).toStrictEqual([
      { left: 3, side: 6, top: 31 },
      { left: 4, side: 4, top: 18 },
      { left: 5, side: 2, top: 5 },
    ]);
  });
});
