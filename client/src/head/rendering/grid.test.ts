import { describe, expect, it } from 'vitest';

import { fakeGl } from '../../../test/helpers/fakeGl.ts';
import { createGrid } from './grid.ts';

describe.each([26, 48, 96])('the grid of a head that is %i cells high', (heightInCells) => {
  const { atlas, cellSize, origin, size } = createGrid(fakeGl(), heightInCells).layout;

  it('has a column of cells on the nose', () => {
    const middle = origin[0] + (size[0] * cellSize) / 2;

    expect(size[0] % 2).toBe(1);
    expect(middle).toBeCloseTo(0, 10);
    expect([origin[2], size[2]]).toStrictEqual([origin[0], size[0]]);
  });

  it('covers a head that turns, and its neck', () => {
    expect(origin[0]).toBeLessThanOrEqual(-1.15);
    expect(origin[1] + size[1] * cellSize).toBeGreaterThan(1.1);
  });

  it('has a place for each cell in an atlas that every graphics card accepts', () => {
    const rows = Math.ceil(size[2] / atlas.columns);

    expect([atlas.width, atlas.height]).toStrictEqual([atlas.columns * size[0], rows * size[1]]);
    expect(Math.max(atlas.width, atlas.height)).toBeLessThanOrEqual(2048); // the least that WebGL2 promises
  });
});
