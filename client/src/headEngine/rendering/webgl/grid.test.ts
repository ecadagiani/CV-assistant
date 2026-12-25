import { describe, expect, it } from 'vitest';

import { gridLayout } from './grid';

describe('gridLayout', () => {
  it('should have one column of cells on the nose when the head is 40 cells tall', () => {
    expect(gridLayout(40).size).toStrictEqual([47, 53, 47]); // 47 is odd: the middle column stands on the nose
  });

  it('should stand around the head, from under its neck, when the head is 40 cells tall', () => {
    const { cellSize, origin } = gridLayout(40);

    expect(cellSize).toBe(0.05); // the head is 2 units tall
    expect(origin).toStrictEqual([-1.175, expect.closeTo(-1.45), -1.175]); // half of 47 cells; the neck ends at -1.4
  });

  it('should fit in 2048 texels, the least that WebGL2 promises, when the head is 96 cells tall, its maximum', () => {
    // 111 slices of 111 × 127 cells, in 11 rows of 11
    expect(gridLayout(96).atlas).toStrictEqual({ columns: 11, height: 1397, width: 1221 });
  });
});
