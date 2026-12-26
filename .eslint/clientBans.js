/** What the code of the client never writes: some imports, a memoization, and a color or a size that is a token. */
import { BANNED_MEMOIZATION, BANNED_REACT_MEMOIZATION, bannedReact } from './react.js';

// the head comes after the text, in a chunk of its own: one static import would put it in the main one
const BANNED_HEAD_CANVAS = {
  caseSensitive: true,
  message: 'the head has a chunk of its own: load it with lazy(() => import()).',
  regex: '(^|/)HeadCanvas(/|$)',
};
// the schemas of zod carry every method they could need, 18 kB gzip that zod/mini leaves out
const BANNED_ZOD = {
  message: 'import zod/mini: its functions stay out of the chunk until they are used.',
  name: 'zod',
};
const NO_UI = bannedReact('store, services, constants and utils hold no UI: no React.');

const TOKEN_MESSAGE = 'take the colors, the font sizes and the z-index from src/styles/tokens.css, by var().';
const SIZE_NAME = '/^(?:font-size|fontSize|z-index|zIndex)$/';
const RAW_COLOR = String.raw`/#(?:[\da-f]{3,4}){1,2}\b|\b(?:color|hsla?|hwb|lab|lch|light-dark|oklab|oklch|rgba?)\(/i`;

// A redeclared rule replaces the previous one entirely: each block repeats the bans it keeps.
export const clientBans = [
  // Every file of src: React Compiler memoizes, zod comes by its small version, and the head stays out of the main chunk
  {
    files: ['client/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: [BANNED_MEMOIZATION, BANNED_ZOD], patterns: [BANNED_HEAD_CANVAS] }],
    },
  },
  // store, services, constants and utils hold no UI: banning the whole of react keeps useMemo, useCallback and memo out
  // their tests are not exempt
  {
    files: ['client/src/{constants,services,store,utils}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [...NO_UI.paths, BANNED_ZOD], patterns: [...NO_UI.patterns, BANNED_HEAD_CANVAS] },
      ],
    },
  },
  // the zone of src/headEngine in client.js refuses the other folders of src, and this one every package
  {
    files: ['client/src/headEngine/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              message: 'the head is an engine without dependency: no React, no store, no package.',
              regex: String.raw`^(?!\.|src/headEngine(/|$))`,
            },
          ],
        },
      ],
    },
  },
  // stylelint reads the CSS of the components: this one finds what comes to it by a constant, a style object or a prop
  {
    files: ['client/src/{answers,app,features,ui}/**/*.{ts,tsx}', 'client/src/styles/!(headPalettes).ts'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        BANNED_REACT_MEMOIZATION,
        { message: TOKEN_MESSAGE, selector: `Literal[value=${RAW_COLOR}]` },
        { message: TOKEN_MESSAGE, selector: `TemplateElement[value.raw=${RAW_COLOR}]` },
        {
          message: TOKEN_MESSAGE,
          selector: String.raw`:matches(Property[key.name=${SIZE_NAME}], Property[key.value=${SIZE_NAME}], JSXAttribute[name.name=${SIZE_NAME}]) Literal[raw=/^['"]?-?\.?\d/]`,
        },
      ],
    },
  },
];
