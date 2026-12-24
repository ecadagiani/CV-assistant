/** The palette as the renderers take it: numbers instead of text. */
import type { HeadPalette } from './types';

import { mix } from './math';

/** Red, green and blue, from 0 to 1. */
type Rgb = readonly [number, number, number];
export type RgbPalette = Record<keyof HeadPalette, Rgb>;

function toRgb(color: `#${string}`): Rgb {
  const channel = (start: number) => parseInt(color.slice(start, start + 2), 16) / 255;
  return [channel(1), channel(3), channel(5)];
}

export const mixColors = (a: Rgb, b: Rgb, share: number): Rgb => [
  mix(a[0], b[0], share),
  mix(a[1], b[1], share),
  mix(a[2], b[2], share),
];

const createPalette = (colorOf: (part: keyof HeadPalette) => Rgb): RgbPalette => ({
  accent: colorOf('accent'),
  head: colorOf('head'),
  headShade: colorOf('headShade'),
  line: colorOf('line'),
  room: colorOf('room'),
  roomShade: colorOf('roomShade'),
});

export const toRgbPalette = (palette: HeadPalette): RgbPalette => createPalette((part) => toRgb(palette[part]));

export const mixPalettes = (from: RgbPalette, to: RgbPalette, share: number): RgbPalette =>
  createPalette((part) => mixColors(from[part], to[part], share));
