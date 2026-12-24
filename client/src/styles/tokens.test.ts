/** The tokens are read as text: jsdom resolves neither light-dark() nor color-mix(). */
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import html from '../../index.html?raw';
import { MEDIA } from './breakpoints.ts';
import tokens from './tokens.css?raw';

type Rgb = [number, number, number];

const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];

// read from the disk: import.meta.glob would import every file of src, and knip could not tell which one nobody uses
const SRC = path.join(import.meta.dirname, '..');
const code = globSync('**/*.{css,ts,tsx}', { cwd: SRC, exclude: ['**/*.test.{ts,tsx}'] })
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the files of src
  .map((file) => readFileSync(path.join(SRC, file), 'utf8'))
  .join('\n');
const allMatches = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map(([, name]) => name);

/** The colors with a value of their own in each scheme, as they are written. */
const colors = new Map(
  [...tokens.matchAll(/--([\w-]+): light-dark\((#\w+), (#\w+)\)/g)].map(([, name, light, dark]) => [
    name,
    { dark, light },
  ]),
);
/** How much ink the colors mixed over another one take. */
const inkShares = new Map(
  [...tokens.matchAll(/--([\w-]+): color-mix\(in srgb, var\(--ink-1\) (\d+)%/g)].map(([, name, percentage]) => [
    name,
    Number(percentage) / 100,
  ]),
);

function rgbOf(color: string, scheme: Scheme): Rgb {
  if (color === 'active') return mixWithInk(color, 'panel', scheme);
  const digits = colors.get(color)?.[scheme]?.slice(1) ?? '';
  const hex = digits.length === 3 ? digits.replaceAll(/./g, '$&$&') : digits;
  if (hex.length !== 6) throw new Error(`--${color} is not a light-dark() of two opaque colors`);
  return [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

function mixWithInk(color: string, ground: string, scheme: Scheme): Rgb {
  const share = inkShares.get(color);
  if (share === undefined) throw new Error(`--${color} is not a color-mix() of a whole percentage of --ink-1`);
  const ink = rgbOf('ink-1', scheme);
  return rgbOf(ground, scheme).map((channel, i) => channel * (1 - share) + (ink[i] ?? 0) * share) as Rgb;
}

/** The relative luminance of WCAG. */
function luminance(rgb: Rgb): number {
  const [red, green, blue] = rgb.map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: Rgb | string, second: string, scheme: Scheme): number {
  const luminances = [first, second].map((color) =>
    luminance(typeof color === 'string' ? rgbOf(color, scheme) : color),
  );
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

describe('the tokens', () => {
  it('declare every custom property that the styles read', () => {
    // declared in a style, or given to an element by a component
    const declared = new Set(allMatches(code, /(--[\w-]+)['"]?\s*[:,\]]/g));
    const missing = new Set(allMatches(code, /var\((--[\w-]+)/g).filter((name) => !declared.has(name)));

    expect([...missing]).toStrictEqual([]);
  });

  it('are all read', () => {
    const read = new Set(allMatches(code, /var\((--[\w-]+)/g));

    expect(allMatches(tokens, /(--[\w-]+):/g).filter((name) => !read.has(name))).toStrictEqual([]);
  });

  it('all have a value outside the media queries, which change some of them', () => {
    const [everywhere = ''] = tokens.split('@media');

    expect(new Set(allMatches(everywhere, /(--[\w-]+):/g))).toStrictEqual(new Set(allMatches(tokens, /(--[\w-]+):/g)));
  });

  it('change with the layout at the widths and heights of breakpoints.ts', () => {
    const layouts = allMatches(tokens, /@media ([^{]+) \{/g).filter((query) => /width|height/.test(query ?? ''));

    expect(layouts).toStrictEqual([MEDIA.stacked, MEDIA.short, MEDIA.phone]);
  });

  it('stop every movement for a visitor who asks for less motion', () => {
    const [, reduced = ''] = /@media \(prefers-reduced-motion: reduce\) \{([^}]+)\}/.exec(tokens) ?? [];
    const durations = new Set(allMatches(tokens, /(--d-[\w-]+):/g));

    expect(durations.size).toBeGreaterThan(0);
    expect(allMatches(reduced, /(--d-[\w-]+): 0ms;/g)).toStrictEqual([...durations]);
  });

  it('give every color to the visitor who forces theirs', () => {
    const [ordinary = '', forced = ''] = tokens.split('@media (forced-colors: active)');
    const ordinaryColors = new Set(allMatches(ordinary, /(--[\w-]+): (?:light-dark|color-mix)\(/g));

    expect(new Set(allMatches(forced, /(--[\w-]+): (?:Canvas|CanvasText|Highlight|transparent);/g))).toStrictEqual(
      ordinaryColors,
    );
  });

  it('give the browser the color of the page', () => {
    const metas =
      /<meta name="theme-color" content="(#\w+)" data-scheme="(\w+)" media="\(prefers-color-scheme: (\w+)\)"/g;

    expect([...html.matchAll(metas)].map(([, ...values]) => values)).toStrictEqual(
      SCHEMES.map((scheme) => [colors.get('ground')?.[scheme], scheme, scheme]),
    );
  });

  it('get the theme of the visitor before the first paint, from a script that the page waits for', () => {
    expect(html).toContain('<script src="/theme.js"></script>');
  });
});

describe.each(SCHEMES)('the contrast in %s', (scheme) => {
  it.each([
    ['ink-1', 'ground'],
    ['ink-1', 'panel'],
    ['ink-1', 'active'],
    ['ink-2', 'ground'],
    ['ink-2', 'panel'],
    ['ink-2', 'active'],
    ['signal', 'ground'],
    ['signal', 'panel'],
  ])('lets %s be read on %s, and the other way round', (text, ground) => {
    expect(contrast(text, ground, scheme)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['ground', 'panel', 'active'])('lets the focus ring be seen on %s', (ground) => {
    expect(contrast('signal', ground, scheme)).toBeGreaterThanOrEqual(3);
  });

  // behind the text of the conversation: the page beside the head, the wall under it
  it.each(['ground', 'wall'])('lets a month with one event be seen on %s', (ground) => {
    expect(contrast(mixWithInk('level-1', ground, scheme), ground, scheme)).toBeGreaterThanOrEqual(3);
  });

  it.each(['ground', 'wall'])('takes a month further from %s with each of its events', (ground) => {
    const shades = ['level-0', 'level-1', 'level-2'].map((level) => mixWithInk(level, ground, scheme));
    const contrasts = [...shades, 'ink-1'].map((shade) => contrast(shade, ground, scheme));
    expect(contrasts).toStrictEqual(contrasts.toSorted((a, b) => a - b));
  });
});
