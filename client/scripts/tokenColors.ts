/** The color that a token of tokens.css gives on the page. */
import type { Color } from '../e2e/helpers/pixels.ts';

/** Each token with its value, as it is written. */
export type Tokens = ReadonlyMap<string, string>;
export type Theme = { scheme: 'dark' | 'light'; tokens: Tokens };

/** Reads `#rgb` or `#rrggbb`. */
export function parseHex(hex: string): Color {
  const digits = hex.length === 4 ? hex.replaceAll(/\w/g, '$&$&') : hex;
  if (!/^#\w{6}$/.test(digits)) throw new Error(`${hex} is not an opaque color`);
  const channel = (start: number) => Number.parseInt(digits.slice(start, start + 2), 16);
  return [channel(1), channel(3), channel(5)];
}

/** What color-mix() gives in sRGB: this share of the first color, over the second one. */
function mix(over: Color, under: Color, share: number): Color {
  const channel = (i: 0 | 1 | 2) => over[i] * share + under[i] * (1 - share);
  return [channel(0), channel(1), channel(2)];
}

/** Follows a token to its color, through the ones that it is made of. */
export function colorOf(name: string, theme: Theme): Color {
  const value = theme.tokens.get(name) ?? '';
  const [, alias] = /^var\((--[\w-]+)\)$/.exec(value) ?? [];
  if (alias) return colorOf(alias, theme);

  const [, light, dark] = /^light-dark\((#\w+), (#\w+)\)$/.exec(value) ?? [];
  if (light && dark) return parseHex(theme.scheme === 'light' ? light : dark);

  const [, over, percentage, under] =
    /^color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/.exec(value) ?? [];
  if (!over || !under) throw new Error(`cannot read the color of ${name}: ${value}`);
  return mix(colorOf(over, theme), colorOf(under, theme), Number(percentage) / 100);
}
