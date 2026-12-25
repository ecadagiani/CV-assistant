import type { RgbPalette } from '../colors';
import type { HeadPalette } from '../types';

import { mixPalettes, toRgbPalette } from '../colors';
import { moveToward, smooth } from '../math';

/** In seconds. */
const FADE_TIME = 0.4;

/** Mixes the old colors with the new ones when the page changes them. The first palette is there at once. */
export function createPaletteFade() {
  let previousPalette: HeadPalette | null = null;
  let from: null | RgbPalette = null;
  let shown: null | RgbPalette = null;
  let progress = 1;

  return {
    step: (dt: number, palette: HeadPalette): { isMoving: boolean; palette: RgbPalette } => {
      // compared by its colors: the page may give an equal palette as a new object, and the fade would start again
      if (JSON.stringify(palette) !== JSON.stringify(previousPalette)) {
        previousPalette = palette;
        from = shown;
        progress = 0;
      }
      progress = moveToward(progress, 1, dt / FADE_TIME);
      const goal = toRgbPalette(palette);
      shown = from ? mixPalettes(from, goal, smooth(progress)) : goal;
      return { isMoving: from !== null && progress < 1, palette: shown };
    },
  };
}
