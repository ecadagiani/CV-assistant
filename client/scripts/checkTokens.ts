/**
 * Checks the design tokens: each one is declared, used, and has a value in every mode of the page, and the colors stand
 * out from what is behind them. Prints what is wrong, and exits with an error.
 *
 *   npm run lint:tokens --workspace client
 */
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { Theme, Tokens } from './tokenColors.ts';

import { contrast } from '../e2e/helpers/pixels.ts';
import { MEDIA } from '../src/styles/breakpoints.ts';
import { headPalette } from '../src/styles/headPalettes.ts';
import { colorOf, parseHex } from './tokenColors.ts';

/** A color depends on the scheme, and on the place of the head. */
type Page = { isSide: boolean } & Theme;

const CLIENT = path.join(import.meta.dirname, '..');
const TOKENS_FILE = 'src/styles/tokens.css';

/** WCAG asks for a contrast of 4.5 for text, and of 3 for shapes. */
const MIN_CONTRASTS = [
  { color: '--ink-1', grounds: ['--ground', '--panel', '--active'], min: 4.5 },
  { color: '--ink-2', grounds: ['--ground', '--panel', '--active'], min: 4.5 },
  { color: '--signal', grounds: ['--ground', '--panel'], min: 4.5 },
  { color: '--signal', grounds: ['--active'], min: 3 }, // the focus ring
  { color: '--level-1', grounds: ['--behind-text'], min: 3 }, // a month with one event
];
/** The shades of a month of the timeline: the second one of each pair must stand out more. */
const LEVELS = [
  ['--level-0', '--level-1'],
  ['--level-1', '--level-2'],
  ['--level-2', '--ink-1'],
] as const;

// eslint-disable-next-line security/detect-non-literal-fs-filename -- the files of src
const read = (file: string): string => readFileSync(path.join(CLIENT, file), 'utf8');
const namesIn = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map(([, name = '']) => name);
const tokensIn = (css: string): Tokens =>
  new Map([...css.matchAll(/(--[\w-]+): ([^;]+);/g)].map(([, name = '', value = '']) => [name, value]));

/** The custom properties of each source file. */
const sources = globSync('src/**/*.{css,ts,tsx}', { cwd: CLIENT, exclude: ['**/*.test.{ts,tsx}'] }).map((file) => ({
  // in a style, by a component that gives it to an element, or with a fallback
  declared: namesIn(read(file), /(--[\w-]+)['"]?\s*[:,\]]/g),
  file,
  used: [...new Set(namesIn(read(file), /var\((--[\w-]+)/g))],
}));

// the file has a first block for every page, then one for each media query
const [everywhere = '', ...mediaBlocks] = read(TOKENS_FILE)
  .replaceAll(/\/\*[^]*?\*\//g, '')
  .split('@media ');
const tokens = tokensIn(everywhere);
const names = [...tokens.keys()];
const media = new Map(mediaBlocks.map((block) => [block.slice(0, block.indexOf(' {')), tokensIn(block)]));
const tokensFor = (query: string): Tokens => media.get(query) ?? new Map<string, string>();
const pages = (['light', 'dark'] as const).flatMap((scheme): Page[] => [
  { isSide: true, scheme, tokens },
  { isSide: false, scheme, tokens: new Map([...tokens, ...tokensFor(MEDIA.stacked)]) },
]);

const tokenProblems = [
  ...findUnusedTokens(),
  ...findIncompleteTokens(),
  ...findLayoutMismatch(),
  ...findUnreducedMotion(),
  ...findUnforcedColors(),
  ...pages.flatMap(findWeakContrasts),
  ...pages.flatMap(findWallMismatch),
];
const problems = [...findUndeclaredTokens(), ...tokenProblems.map((problem) => `${TOKENS_FILE}: ${problem}`)];
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exitCode = 1;

function findUndeclaredTokens(): string[] {
  const declared = new Set(sources.flatMap((source) => source.declared));
  return sources.flatMap(({ file, used }) =>
    used.filter((name) => !declared.has(name)).map((name) => `${file}: ${name} is not declared anywhere`),
  );
}

function findUnusedTokens(): string[] {
  const used = new Set(sources.flatMap((source) => source.used));
  return names.filter((name) => !used.has(name)).map((name) => `${name} is never used`);
}

function findIncompleteTokens(): string[] {
  return [...media].flatMap(([query, changed]) =>
    [...changed.keys()].filter((name) => !tokens.has(name)).map((name) => `${name} only has a value in ${query}`),
  );
}

/** CSS cannot read breakpoints.ts. The order counts too: a phone matches the first query and the last, which wins. */
function findLayoutMismatch(): string[] {
  const queries = [...media.keys()].filter((query) => /width|height/.test(query)).join(' then ');
  const expected = [MEDIA.stacked, MEDIA.short, MEDIA.phone].join(' then ');
  return queries === expected ? [] : [`the layouts change at ${queries}, and in breakpoints.ts at ${expected}`];
}

function findUnreducedMotion(): string[] {
  const reduced = tokensFor('(prefers-reduced-motion: reduce)');
  return names
    .filter((name) => name.startsWith('--d-') && reduced.get(name) !== '0ms')
    .map((name) => `${name} is not 0ms for a visitor who asks for less motion`);
}

function findUnforcedColors(): string[] {
  const forced = tokensFor('(forced-colors: active)');
  return [...tokens]
    .filter(([, value]) => /^(?:light-dark|color-mix)\(/.test(value))
    .filter(([name]) => !/^(?:Canvas|CanvasText|Highlight|transparent)$/.test(forced.get(name) ?? ''))
    .map(([name]) => `${name} keeps its color for a visitor who forces theirs`);
}

function findWeakContrasts(page: Page): string[] {
  const contrastOf = (color: string, ground: string) => contrast(colorOf(color, page), colorOf(ground, page));
  const pale = MIN_CONTRASTS.flatMap(({ color, grounds, min }) =>
    grounds
      .filter((ground) => contrastOf(color, ground) < min)
      .map((ground) => `${color} has a contrast under ${min} on ${ground}`),
  );
  const flat = LEVELS.filter(
    ([paler, stronger]) => contrastOf(stronger, '--behind-text') <= contrastOf(paler, '--behind-text'),
  ).map(([paler, stronger]) => `${stronger} does not stand out more than ${paler}`);
  return [...pale, ...flat].map((problem) => `${problem}, ${describePage(page)}`);
}

/** The renderer of the head cannot read the tokens: it has a copy of this color. */
function findWallMismatch(page: Page): string[] {
  const { room } = headPalette({ isDimmed: false, isSide: page.isSide, scheme: page.scheme });
  const isSame = String(colorOf('--wall', page)) === String(parseHex(room));
  return isSame ? [] : [`--wall is not the room of headPalettes.ts, ${room}, ${describePage(page)}`];
}

function describePage({ isSide, scheme }: Page): string {
  return `in ${scheme}, with the head ${isSide ? 'beside' : 'above'} the text`;
}
