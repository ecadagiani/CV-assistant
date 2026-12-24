import { describe, expect, it } from 'vitest';

import { byPosition, findLinksInRow, placeSkills, toLines, toPosition } from './coordinates';

describe('toPosition', () => {
  it.each([
    { cell: 'A1', position: { column: 0, row: 0 } },
    { cell: 'C2', position: { column: 2, row: 1 } },
    { cell: 'B10', position: { column: 1, row: 9 } },
  ])('should be $position when the cell is $cell', ({ cell, position }) => {
    expect(toPosition(cell)).toStrictEqual(position);
  });
});

describe('byPosition', () => {
  it('should read row by row, from left to right', () => {
    const positions = [
      { column: 1, row: 1 },
      { column: 0, row: 1 },
      { column: 2, row: 0 },
    ];

    expect(positions.toSorted(byPosition)).toStrictEqual([
      { column: 2, row: 0 },
      { column: 0, row: 1 },
      { column: 1, row: 1 },
    ]);
  });
});

describe('placeSkills', () => {
  const PASTA = { name: 'Pasta', score: 2 };
  const GNOCCHI = { name: 'Gnocchi', score: 1 };
  const COOKING = { highlight: true, name: 'Cooking', score: 5 };

  it('should give the skills in the order of reading, the main one marked', () => {
    const skills = placeSkills({ A2: { item: PASTA, variant: GNOCCHI }, B1: { item: COOKING } }, []);

    expect(skills).toStrictEqual([
      { back: undefined, cell: 'B1', face: COOKING, isFlipped: false, isMain: true, position: { column: 1, row: 0 } },
      { back: GNOCCHI, cell: 'A2', face: PASTA, isFlipped: false, isMain: false, position: { column: 0, row: 1 } },
    ]);
  });

  it('should show the other skill of a cell when it is flipped', () => {
    const skills = placeSkills({ A2: { item: PASTA, variant: GNOCCHI } }, ['A2']);

    expect(skills).toStrictEqual([
      { back: PASTA, cell: 'A2', face: GNOCCHI, isFlipped: true, isMain: false, position: { column: 0, row: 1 } },
    ]);
  });
});

describe('toLines', () => {
  it.each([
    { from: 'B1', line: { across: 0, column: 1, down: 1, goesLeft: false, row: 0 }, to: 'B2', way: 'straight down' },
    { from: 'A1', line: { across: 1, column: 0, down: 1, goesLeft: false, row: 0 }, to: 'B2', way: 'to the right' },
    { from: 'C1', line: { across: 2, column: 0, down: 2, goesLeft: true, row: 0 }, to: 'A3', way: 'to the left' },
    { from: 'A3', line: { across: 2, column: 0, down: 2, goesLeft: true, row: 0 }, to: 'C1', way: 'to the left' },
  ])('should go $way when the link is written from $from to $to', ({ from, line, to }) => {
    expect(toLines([{ from, to }])).toStrictEqual([line]);
  });

  it('should leave out a link between two skills of one row', () => {
    expect(toLines([{ from: 'A1', to: 'B1' }])).toStrictEqual([]);
  });
});

describe('findLinksInRow', () => {
  it('should find the links between two skills of one row', () => {
    const links = [
      { from: 'A1', to: 'A2' },
      { from: 'A1', to: 'B1' },
    ];

    expect(findLinksInRow(links)).toStrictEqual([{ from: 'A1', to: 'B1' }]);
  });
});
