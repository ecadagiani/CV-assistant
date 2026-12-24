import { describe, expect, it } from 'vitest';

import { plainPalette } from '../../test/helpers/headInput.ts';
import { mixPalettes, paint } from './colors.ts';

describe('the painted palette', () => {
  it('has red, green and blue for each part of the scene', () => {
    const palette = {
      accent: '#ff0033',
      head: '#ffffff',
      headShade: '#333333',
      line: '#000000',
      room: '#00ff00',
      roomShade: '#003300',
    } as const;

    expect(paint(palette)).toStrictEqual({
      accent: [1, 0, 0.2],
      head: [1, 1, 1],
      headShade: [0.2, 0.2, 0.2],
      line: [0, 0, 0],
      room: [0, 1, 0],
      roomShade: [0, 0.2, 0],
    });
  });

  it('mixes with another one', () => {
    const [black, white] = [paint(plainPalette('#000000')), paint(plainPalette('#ffffff'))];

    expect(mixPalettes(black, white, 0.25)).toStrictEqual({
      accent: [0.25, 0.25, 0.25],
      head: [0.25, 0.25, 0.25],
      headShade: [0.25, 0.25, 0.25],
      line: [0.25, 0.25, 0.25],
      room: [0.25, 0.25, 0.25],
      roomShade: [0.25, 0.25, 0.25],
    });
  });
});
