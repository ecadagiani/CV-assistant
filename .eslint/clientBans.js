/** What the code of the client never writes: some imports, a memoization, and a color or a size that is a token. */
import { BEFORE_TOKENS } from './beforeTokens.ts';
import { BANNED_MEMOIZATION, BANNED_REACT_MEMOIZATION, bannedReact } from './react.js';

// three.js comes through react-lava-lamp, which loads it with import(): one static import would put it in the main chunk
const BANNED_THREE = {
  group: ['three', 'three/*', '@react-three/*'],
  message: 'three.js has a chunk of its own: only react-lava-lamp imports it, with import().',
};
// the head comes after the text, in a chunk of its own: one static import would put it in the main one
const BANNED_HEAD_CANVAS = {
  caseSensitive: true,
  message: 'the head has a chunk of its own: load it with lazy(() => import()).',
  regex: '(^|/)HeadCanvas(/|$)',
};
// the CommonJS lodash is one module: `import { debounce } from 'lodash'` puts all of it in the chunk
const BANNED_LODASH = { message: 'import each lodash function from its own module: lodash/<name>.', name: 'lodash' };
const NO_UI = bannedReact('store, services, constants and utils hold no UI: no React.');

const TOKEN_MESSAGE = 'take the colors, the font sizes and the z-index from src/styles/tokens.css, by var().';
const RAW_COLOR = String.raw`/#(?:[\da-f]{3,4}){1,2}\b|\b(?:color|hsla?|hwb|lab|lch|light-dark|oklab|oklch|rgba?)\(/i`;

// A redeclared rule replaces the previous one entirely: each block repeats the bans it keeps.
export const clientBans = [
  // Every file of src: React Compiler memoizes, lodash comes one function at a time, and three.js and the head stay out
  // of the main chunk
  {
    files: ['client/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [BANNED_MEMOIZATION, BANNED_LODASH], patterns: [BANNED_THREE, BANNED_HEAD_CANVAS] },
      ],
    },
  },
  // store, services, constants and utils hold no UI: banning the whole of react keeps useMemo, useCallback and memo out
  // their tests are not exempt
  {
    files: ['client/src/{constants,services,store,utils}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [...NO_UI.paths, BANNED_LODASH], patterns: [...NO_UI.patterns, BANNED_THREE, BANNED_HEAD_CANVAS] },
      ],
    },
  },
  // the zone of src/head in client.js refuses the other folders of src, and this one every package
  {
    files: ['client/src/head/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              message: 'the head is an engine without dependency: no React, no store, no package.',
              regex: String.raw`^(?!\.|src/head(/|$))`,
            },
          ],
        },
      ],
    },
  },
  // stylelint reads the CSS of the components: this one finds what comes to it by a constant, a style object or a prop
  {
    files: ['client/src/{components,controllers}/**/*.{ts,tsx}', 'client/src/styles/controls.ts'],
    ignores: ['**/*.test.{ts,tsx}', ...BEFORE_TOKENS],
    rules: {
      'no-restricted-syntax': [
        'error',
        BANNED_REACT_MEMOIZATION,
        { message: TOKEN_MESSAGE, selector: `Literal[value=${RAW_COLOR}]` },
        { message: TOKEN_MESSAGE, selector: `TemplateElement[value.raw=${RAW_COLOR}]` },
        {
          message: TOKEN_MESSAGE,
          selector: String.raw`Property[key.name=/^(?:fontSize|zIndex)$/][value.raw=/^['"]?\d/]`,
        },
      ],
    },
  },
];
