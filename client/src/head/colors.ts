/** The colors as the renderers take them: numbers, not text. */
import type { HeadPalette } from './types.ts';

import { mix } from './math.ts';

/** Red, green and blue, from 0 to 1. */
type Rgb = readonly [number, number, number];
export type PaintedPalette = Record<keyof HeadPalette, Rgb>;

function toRgb(color: `#${string}`): Rgb {
  const channel = (start: number) => parseInt(color.slice(start, start + 2), 16) / 255;
  return [channel(1), channel(3), channel(5)];
}

export const mixColors = (a: Rgb, b: Rgb, share: number): Rgb => [
  mix(a[0], b[0], share),
  mix(a[1], b[1], share),
  mix(a[2], b[2], share),
];

const paintEach = (colorOf: (part: keyof HeadPalette) => Rgb): PaintedPalette => ({
  accent: colorOf('accent'),
  head: colorOf('head'),
  headShade: colorOf('headShade'),
  line: colorOf('line'),
  room: colorOf('room'),
  roomShade: colorOf('roomShade'),
});

export const paint = (palette: HeadPalette): PaintedPalette => paintEach((part) => toRgb(palette[part]));

export const mixPalettes = (from: PaintedPalette, to: PaintedPalette, share: number): PaintedPalette =>
  paintEach((part) => mixColors(from[part], to[part], share));
