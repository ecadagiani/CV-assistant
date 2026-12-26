import { describe, expect, it } from 'vitest';

import { mixColors, toRgbPalette } from './colors';

describe('toRgbPalette', () => {
  it('should give red, green and blue from 0 to 1 when the colors are hexadecimal', () => {
    const palette = toRgbPalette({
      accent: '#ff0033',
      head: '#ffffff',
      headShade: '#333333',
      line: '#000000',
      room: '#00ff00',
      roomShade: '#003300',
    });

    expect(palette).toStrictEqual({
      accent: [1, 0, 0.2],
      head: [1, 1, 1],
      headShade: [0.2, 0.2, 0.2],
      line: [0, 0, 0],
      room: [0, 1, 0],
      roomShade: [0, 0.2, 0],
    });
  });
});

describe('mixColors', () => {
  it('should go a quarter of the way when the share is 0.25', () => {
    expect(mixColors([0, 1, 0], [1, 0, 0], 0.25)).toStrictEqual([0.25, 0.75, 0]);
  });
});
