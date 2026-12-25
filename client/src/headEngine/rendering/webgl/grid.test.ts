import { describe, expect, it } from 'vitest';

import { gridLayout } from './grid';

describe('gridLayout', () => {
  it('should have one column of cells on the nose when the head is 40 cells tall', () => {
    expect(gridLayout(40)).toStrictEqual({
      atlas: { columns: 7, height: 371, width: 329 },
      cellSize: 0.05,
      origin: [-1.175, expect.closeTo(-1.45), -1.175],
      size: [47, 53, 47],
    });
  });

  it('should fit in 2048 texels, the least that WebGL2 promises, when the head has the most cells', () => {
    expect(gridLayout(96).atlas).toStrictEqual({ columns: 11, height: 1397, width: 1221 });
  });
});
