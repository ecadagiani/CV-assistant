/** What the page says to the head, for the tests that only change a part of it. */
import type { HeadInput, HeadPalette } from '../../src/headEngine/types';

/** The same color everywhere: a test reads it on any part of the scene. */
export const plainPalette = (color: `#${string}`): HeadPalette => ({
  accent: color,
  head: color,
  headShade: color,
  line: color,
  room: color,
  roomShade: color,
});

/** The head on the right of a page of 1440 × 900 pixels, at rest. */
export const HEAD_INPUT: HeadInput = {
  activity: 'idle',
  isStill: false,
  palette: plainPalette('#000000'),
  places: {
    caret: { x: 200, y: 850 },
    slot: { canvasWidth: 1440, height: 600, width: 500, x: 850, y: 150 },
    text: { x: 300, y: 400 },
  },
  speech: null,
};
