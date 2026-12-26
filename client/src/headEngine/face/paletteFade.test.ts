import { describe, expect, it } from 'vitest';

import { plainPalette } from '../../../test/helpers/headInput';
import { createPaletteFade } from './paletteFade';

const BLACK = plainPalette('#000000');
const WHITE = plainPalette('#ffffff');

describe('createPaletteFade', () => {
  it('should show the first palette at once when the head starts', () => {
    const { isMoving, palette } = createPaletteFade().step(0.016, WHITE);

    expect(palette.room).toStrictEqual([1, 1, 1]);
    expect(isMoving).toBe(false);
  });

  it('should be halfway to the new palette when it changed 200 ms ago', () => {
    const fade = createPaletteFade();
    fade.step(0.016, BLACK);

    const { isMoving, palette } = fade.step(0.2, WHITE);

    expect(palette.head).toStrictEqual([0.5, 0.5, 0.5]);
    expect(isMoving).toBe(true);
  });

  it('should show the new palette when it changed 400 ms ago', () => {
    const fade = createPaletteFade();
    fade.step(0.016, BLACK);

    const { isMoving, palette } = fade.step(0.4, WHITE);

    expect(palette.head).toStrictEqual([1, 1, 1]);
    expect(isMoving).toBe(false);
  });

  it('should go on with its fade when the page gives the same colors again', () => {
    const fade = createPaletteFade();
    fade.step(0.016, BLACK);
    fade.step(0.2, WHITE);

    const { palette } = fade.step(0.2, { ...WHITE });

    expect(palette.head).toStrictEqual([1, 1, 1]);
  });

  it('should start from the colors on the screen when the palette changes during a fade', () => {
    const fade = createPaletteFade();
    fade.step(0.016, BLACK);
    fade.step(0.2, WHITE);

    const { palette } = fade.step(0, BLACK);

    expect(palette.head).toStrictEqual([0.5, 0.5, 0.5]);
  });
});
