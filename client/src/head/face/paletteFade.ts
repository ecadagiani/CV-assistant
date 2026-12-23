/** When the page changes the colors of the scene, they mix for a moment. */
import type { PaintedPalette } from '../colors.ts';
import type { HeadPalette } from '../types.ts';

import { mixPalettes, paint } from '../colors.ts';
import { smooth } from '../math.ts';

const FADE_TIME = 0.4;

export function createPaletteFade() {
  let target: HeadPalette | null = null;
  let from: null | PaintedPalette = null;
  let painted: null | PaintedPalette = null;
  let progress = 1;

  return {
    step: (dt: number, palette: HeadPalette): { isMoving: boolean; painted: PaintedPalette } => {
      // compared by its colors: the page may give an equal palette as a new object, and the fade would start again
      if (JSON.stringify(palette) !== JSON.stringify(target)) {
        target = palette;
        from = painted; // nothing the first time: the first palette is there at once
        progress = 0;
      }
      progress = Math.min(1, progress + dt / FADE_TIME);
      painted = from ? mixPalettes(from, paint(palette), smooth(progress)) : paint(palette);
      return { isMoving: from !== null && progress < 1, painted };
    },
  };
}
