import { describe, expect, it } from 'vitest';

import { plainPalette } from '../../../test/helpers/headInput.ts';
import { createPaletteFade } from './paletteFade.ts';

const [BLACK, WHITE] = [plainPalette('#000000'), plainPalette('#ffffff')];

describe('the fade of the palette', () => {
  it('has nothing to mix at the start', () => {
    const { isMoving, painted } = createPaletteFade().step(0.016, WHITE);

    expect(isMoving).toBe(false);
    expect(painted.room).toStrictEqual([1, 1, 1]);
  });

  it('goes from one palette to the other in 400 ms', () => {
    const fade = createPaletteFade();
    fade.step(0.016, BLACK);

    expect(fade.step(0.2, WHITE).painted.head).toStrictEqual([0.5, 0.5, 0.5]);
    expect(fade.step(0.1, { ...WHITE }).isMoving).toBe(true);
    expect(fade.step(0.11, WHITE)).toMatchObject({ isMoving: false, painted: { head: [1, 1, 1] } });
  });

  it('turns back from the color it had reached', () => {
    const fade = createPaletteFade();
    fade.step(0.016, BLACK);
    fade.step(0.2, WHITE);

    expect(fade.step(0, BLACK).painted.head).toStrictEqual([0.5, 0.5, 0.5]);
  });
});
