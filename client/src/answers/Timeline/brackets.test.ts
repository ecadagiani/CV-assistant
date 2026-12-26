/** Brackets beside squares of 12 px. The first column stands at 6.5, and the next one 10 px further. */
import { describe, expect, it } from 'vitest';

import type { Month } from 'src/utils/eventPeriod';

import type { PlacedItem } from './placeItems';
import type { DatedEvent, TimelineItem } from './timelineItems';

import { toBrackets, toColumns } from './brackets';

const SIZE = { columnGap: 10, end: 10, tick: 4 };
const SQUARES = {
  cellSize: 12,
  monthTops: new Map([
    [1, 60],
    [2, 46],
    [3, 32],
    [4, 18],
    [5, 4],
  ]),
};

const dated = (id: string, first: Month, last: Month): DatedEvent => ({
  event: { id, start: '', text: '', title: '' },
  period: { first, isOngoing: false, last },
});
const card = (id: string, first: Month, last: Month): TimelineItem => ({
  dated: dated(id, first, last),
  first,
  id,
  isParallel: false,
  last,
  type: 'card',
});
/** An item at its place, without what a bracket does not need: the size of the card and its top. */
const placed = (id: string, lines: { lineY: number; newestY: number; oldestY: number }): PlacedItem => ({
  ...lines,
  dateMiddle: 0,
  height: 0,
  id,
  top: 0,
});

describe('toBrackets', () => {
  it('should draw a tick at both ends and a line to the date when an event is alone', () => {
    const layout = { ...SQUARES, items: [placed('job', { lineY: 10, newestY: 10, oldestY: 38 })] };

    const brackets = toBrackets([card('job', 3, 5)], layout, SIZE);

    expect(brackets).toStrictEqual({
      paths: [{ id: 'job', path: 'M6.5 10.5V38.5M2.5 10.5H6.5M2.5 38.5H6.5M6.5 10.5H20' }],
      width: 20,
    });
  });

  it('should draw the longer bracket nearer to the squares, down to its date, when two events overlap', () => {
    const layout = {
      ...SQUARES,
      items: [
        placed('short', { lineY: 10, newestY: 10, oldestY: 24 }),
        placed('long', { lineY: 64, newestY: 10, oldestY: 38 }),
      ],
    };

    const brackets = toBrackets([card('long', 3, 5), card('short', 4, 5)], layout, SIZE);

    expect(brackets).toStrictEqual({
      paths: [
        { id: 'short', path: 'M16.5 10.5V24.5M12.5 10.5H16.5M12.5 24.5H16.5M16.5 10.5H30' },
        { id: 'long', path: 'M6.5 10.5V64.5M2.5 10.5H6.5M2.5 38.5H6.5M6.5 64.5H30' },
      ],
      width: 30,
    });
  });

  it('should draw one tick per step when an item is a list', () => {
    const steps = [dated('third', 5, 5), dated('second', 3, 3), dated('first', 1, 1)];
    const layout = { ...SQUARES, items: [placed('list', { lineY: 10, newestY: 10, oldestY: 66 })] };

    const brackets = toBrackets([{ first: 1, id: 'list', last: 5, steps, type: 'steps' }], layout, SIZE);

    expect(brackets.paths).toStrictEqual([
      { id: 'list', path: 'M6.5 10.5V66.5M2.5 10.5H6.5M2.5 38.5H6.5M2.5 66.5H6.5M6.5 10.5H20' },
    ]);
  });

  it('should join the last tick and the line to the date when they are level with the same square', () => {
    const layout = { ...SQUARES, items: [placed('job', { lineY: 28, newestY: 10, oldestY: 24 })] };

    const brackets = toBrackets([card('job', 4, 5)], layout, SIZE);

    expect(brackets.paths).toStrictEqual([{ id: 'job', path: 'M6.5 10.5V28.5M2.5 10.5H6.5M2.5 28.5H6.5M6.5 28.5H20' }]);
  });

  it('should cut a bracket 3 px around the line of another event when it goes through', () => {
    const layout = {
      ...SQUARES,
      items: [
        placed('short', { lineY: 10, newestY: 10, oldestY: 52 }),
        placed('long', { lineY: 40, newestY: 10, oldestY: 66 }),
      ],
    };

    const brackets = toBrackets([card('long', 1, 5), card('short', 2, 5)], layout, SIZE);

    expect(brackets.paths).toStrictEqual([
      { id: 'short', path: 'M16.5 10.5V37.5M16.5 43.5V52.5M12.5 10.5H16.5M12.5 52.5H16.5M16.5 10.5H30' },
      { id: 'long', path: 'M6.5 10.5V66.5M2.5 10.5H6.5M2.5 66.5H6.5M6.5 40.5H30' },
    ]);
  });

  it('should leave out a tick when the line of another event would hide it', () => {
    const layout = {
      ...SQUARES,
      items: [
        placed('short', { lineY: 10, newestY: 10, oldestY: 52 }),
        placed('long', { lineY: 51, newestY: 10, oldestY: 66 }),
      ],
    };

    const brackets = toBrackets([card('long', 1, 5), card('short', 2, 5)], layout, SIZE);

    expect(brackets.paths[0]).toStrictEqual({ id: 'short', path: 'M16.5 10.5V48.5M12.5 10.5H16.5M16.5 10.5H30' });
  });

  it('should draw the brackets closer when they need more columns than the months do', () => {
    const layout = {
      ...SQUARES,
      items: [
        placed('third', { lineY: 80, newestY: 10, oldestY: 10 }),
        placed('second', { lineY: 180, newestY: 38, oldestY: 38 }),
        placed('first', { lineY: 280, newestY: 66, oldestY: 66 }),
      ],
    };

    const brackets = toBrackets([card('third', 5, 5), card('second', 3, 3), card('first', 1, 1)], layout, SIZE);

    // three columns, 5 px apart, in the width of two
    expect(brackets).toStrictEqual({
      paths: [
        { id: 'third', path: 'M16.5 10.5V80.5M12.5 10.5H16.5M16.5 80.5H30' },
        { id: 'second', path: 'M11.5 38.5V180.5M7.5 38.5H11.5M11.5 180.5H30' },
        { id: 'first', path: 'M6.5 66.5V280.5M2.5 66.5H6.5M6.5 280.5H30' },
      ],
      width: 30,
    });
  });

  it.each([
    { cellSize: 12, width: 20 },
    { cellSize: 16, width: 16 },
  ])('should take $width px when a square takes $cellSize px, so that the cards keep their width', (sizes) => {
    const layout = {
      cellSize: sizes.cellSize,
      items: [placed('job', { lineY: 10, newestY: 10, oldestY: 38 })],
      monthTops: SQUARES.monthTops,
    };

    const brackets = toBrackets([card('job', 3, 5)], layout, SIZE);

    expect(brackets.width).toBe(sizes.width);
  });
});

describe('toColumns', () => {
  it('should put two brackets in one column when the second starts under the first', () => {
    const columns = toColumns([
      placed('upper', { lineY: 10, newestY: 10, oldestY: 24 }),
      placed('lower', { lineY: 38, newestY: 38, oldestY: 80 }),
    ]);

    expect(columns).toStrictEqual(
      new Map([
        ['lower', 0],
        ['upper', 0],
      ]),
    );
  });

  it('should skip a free column when a line would go through another bracket from there', () => {
    const columns = toColumns([
      placed('upper long', { lineY: 0, newestY: 0, oldestY: 80 }),
      placed('upper', { lineY: 50, newestY: 50, oldestY: 100 }), // beside `upper long`
      placed('between', { lineY: 95, newestY: 90, oldestY: 120 }), // beside `upper` and `lower`, no long one
      placed('lower', { lineY: 160, newestY: 110, oldestY: 160 }), // beside `lower long`
      placed('lower long', { lineY: 130, newestY: 130, oldestY: 210 }),
    ]);

    expect(columns.get('upper long')).toBe(0);
    expect(columns.get('upper')).toBe(1);
    expect(columns.get('between')).toBe(2); // from column 0, which is free, its line at 95 would go through `upper`
    expect(columns.get('lower')).toBe(1);
    expect(columns.get('lower long')).toBe(0);
  });
});
