/** The tokens are read as text: jsdom resolves neither light-dark() nor color-mix(). */
import { describe, expect, it } from 'vitest';

import html from '../../index.html?raw';
import { MEDIA } from './breakpoints.ts';
import tokens from './tokens.css?raw';

type Rgb = [number, number, number];

const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];

const sources = import.meta.glob<string>(['../**/*.{css,ts,tsx}', '!../**/*.test.{ts,tsx}'], {
  eager: true,
  import: 'default',
  query: '?raw',
});
const allMatches = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map(([, name]) => name);

/** The colors with a value of their own in each scheme, as they are written. */
const colors = new Map(
  [...tokens.matchAll(/--([\w-]+): light-dark\((#\w+), (#\w+)\)/g)].map(([, name, light, dark]) => [
    name,
    { dark, light },
  ]),
);
const activeShare =
  Number(/--active: color-mix\(in srgb, var\(--ink-1\) (\d+)%, var\(--panel\)\)/.exec(tokens)?.[1]) / 100;

function rgbOf(color: string, scheme: Scheme): Rgb {
  if (color === 'active') {
    const ink = rgbOf('ink-1', scheme);
    return rgbOf('panel', scheme).map((channel, i) => channel * (1 - activeShare) + (ink[i] ?? 0) * activeShare) as Rgb;
  }
  const digits = colors.get(color)?.[scheme]?.slice(1) ?? '';
  const hex = digits.length === 3 ? digits.replaceAll(/./g, '$&$&') : digits;
  if (hex.length !== 6) throw new Error(`--${color} is not a light-dark() of two opaque colors`);
  return [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

/** The relative luminance of WCAG. */
function luminance(rgb: Rgb): number {
  const [red, green, blue] = rgb.map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string, scheme: Scheme): number {
  const luminances = [first, second].map((color) => luminance(rgbOf(color, scheme)));
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

describe('the tokens', () => {
  it('declare every custom property that the styles read', () => {
    const code = Object.values(sources).join('\n');
    // declared in a style, or given to an element by a component
    const declared = new Set(allMatches(code, /(--[\w-]+)['"]?\s*[:,\]]/g));
    const missing = new Set(allMatches(code, /var\((--[\w-]+)/g).filter((name) => !declared.has(name)));

    expect([...missing]).toStrictEqual([]);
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

    expect(new Set(allMatches(forced, /(--[\w-]+): (?:Canvas|CanvasText|Highlight);/g))).toStrictEqual(ordinaryColors);
  });

  it('give the browser the color of the page', () => {
    const metas =
      /<meta name="theme-color" content="(#\w+)" data-scheme="(\w+)" media="\(prefers-color-scheme: (\w+)\)"/g;

    expect([...html.matchAll(metas)].map(([, ...values]) => values)).toStrictEqual(
      SCHEMES.map((scheme) => [colors.get('room')?.[scheme], scheme, scheme]),
    );
  });
});

describe.each(SCHEMES)('the contrast in %s', (scheme) => {
  it.each([
    ['ink-1', 'room'],
    ['ink-1', 'panel'],
    ['ink-1', 'active'],
    ['ink-2', 'room'],
    ['ink-2', 'panel'],
    ['ink-2', 'active'],
    ['signal', 'room'],
    ['signal', 'panel'],
  ])('lets %s be read on %s, and the other way round', (text, ground) => {
    expect(contrast(text, ground, scheme)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['room', 'panel', 'active'])('lets the focus ring be seen on %s', (ground) => {
    expect(contrast('signal', ground, scheme)).toBeGreaterThanOrEqual(3);
  });
});
