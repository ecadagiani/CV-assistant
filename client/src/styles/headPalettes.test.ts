import { describe, expect, it } from 'vitest';

import { headPalette } from './headPalettes.ts';
import tokens from './tokens.css?raw';

/** The wall of the page as tokens.css writes it: for every page, then for the stacked ones. */
const [side, stacked] = [...tokens.matchAll(/--wall: light-dark\((#\w+), (#\w+)\)/g)].map(([, light, dark]) => ({
  dark,
  light,
}));

describe('headPalette', () => {
  it.each([
    ['light', true, side],
    ['dark', true, side],
    ['light', false, stacked],
    ['dark', false, stacked],
  ] as const)(
    'draws in %s the wall that the page shows without the head (beside the text: %s)',
    (scheme, isSide, wall) => {
      expect(headPalette({ isDimmed: false, isSide, scheme }).room).toBe(wall?.[scheme]);
    },
  );

  it('dims the head and leaves the room and its red as they are', () => {
    const look = { isSide: true, scheme: 'dark' } as const;
    const { head, headShade, line, ...unchanged } = headPalette({ ...look, isDimmed: false });
    const dimmed = headPalette({ ...look, isDimmed: true });

    expect(dimmed).toMatchObject(unchanged);
    for (const [name, color] of Object.entries({ head, headShade, line })) {
      expect(dimmed[name as keyof typeof dimmed]).not.toBe(color);
    }
  });
});
