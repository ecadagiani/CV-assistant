import { describe, expect, it } from 'vitest';

import { byPosition, findLinksInRow, toLines, toPosition } from './coordinates.ts';

describe('toPosition', () => {
  it('reads the column in the letter and the row in the number', () => {
    expect(['A1', 'C2', 'B10'].map(toPosition)).toStrictEqual([
      { column: 0, row: 0 },
      { column: 2, row: 1 },
      { column: 1, row: 9 },
    ]);
  });
});

describe('byPosition', () => {
  it('reads row by row, from left to right', () => {
    const cells = ['B2', 'A2', 'C1', 'A1'].map((cell) => ({ cell, ...toPosition(cell) }));
    expect(cells.toSorted(byPosition).map(({ cell }) => cell)).toStrictEqual(['A1', 'C1', 'A2', 'B2']);
  });
});

describe('toLines', () => {
  it('goes straight down in a column', () => {
    expect(toLines([{ from: 'B1', to: 'B2' }])).toStrictEqual([
      { across: 0, column: 1, down: 1, goesLeft: false, row: 0 },
    ]);
  });

  it('leans to the column of the lower skill', () => {
    expect(
      toLines([
        { from: 'A1', to: 'B2' },
        { from: 'C1', to: 'A3' },
      ]),
    ).toStrictEqual([
      { across: 1, column: 0, down: 1, goesLeft: false, row: 0 },
      { across: 2, column: 0, down: 2, goesLeft: true, row: 0 },
    ]);
  });

  it('is the same line when the link is written upwards', () => {
    expect(toLines([{ from: 'A2', to: 'B1' }])).toStrictEqual(toLines([{ from: 'B1', to: 'A2' }]));
  });

  it('has no line for a link in one row', () => {
    expect(toLines([{ from: 'A1', to: 'B1' }])).toStrictEqual([]);
  });
});

describe('findLinksInRow', () => {
  it('finds the links that no line can show', () => {
    const inRow = { from: 'A1', to: 'B1' };
    expect(findLinksInRow([{ from: 'A1', to: 'A2' }, inRow])).toStrictEqual([inRow]);
  });
});
