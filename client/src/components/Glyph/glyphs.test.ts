import { describe, expect, it } from 'vitest';

import fonts from '../../styles/fonts.css?raw';
import { GLYPHS } from './glyphs.ts';

/** The ranges of characters that the files of the font hold, in one weight. */
function rangesOf(weight: number): [number, number][] {
  return fonts
    .split('@font-face')
    .filter((face) => face.includes('unicode-range') && face.includes(`font-weight: ${String(weight)};`))
    .flatMap((face) => face.match(/U\+[\dA-F-]+/g) ?? [])
    .map((range) => {
      const [first = '', last = first] = range.slice('U+'.length).split('-');
      return [parseInt(first, 16), parseInt(last, 16)];
    });
}

describe('the glyphs', () => {
  it.each([400, 700])('are all drawn by the font of the page, in weight %i', (weight) => {
    const ranges = rangesOf(weight);
    const missing = Object.entries(GLYPHS).filter(([, character]) => {
      const code = character.codePointAt(0) ?? 0;
      return !ranges.some(([first, last]) => first <= code && code <= last);
    });

    expect(ranges.length).toBeGreaterThan(0);
    expect(missing).toStrictEqual([]);
  });
});
