/** The rules of the client alone: its layers, and the folders that hold no UI. */
import { createNodeResolver } from 'eslint-plugin-import-x';
import path from 'node:path';

import { BANNED_MEMOIZATION, bannedReact } from './react.js';
import { inFolder, ROOT } from './shared.js';

const CLIENT = path.join(ROOT, 'client');

const THREE_MESSAGE =
  'three.js has a chunk of its own, with the 3D scene: only components/Scene3D imports it, and only import() loads Scene3D.';
// The patterns of no-restricted-imports that keep three.js out of the main chunk. The regex matches the Scene3D folder
// however the import spells it: `src/components/Scene3D`, `../Scene3D/LavaLamp`, `../../components/Scene3D`.
// no-restricted-imports ignores import(), the only way Scene3D is loaded.
const BANNED_THREE = [
  { group: ['three', 'three/*', '@react-three/*'], message: THREE_MESSAGE },
  { message: THREE_MESSAGE, regex: '(^|/)Scene3D(/|$)' },
];
// the CommonJS lodash is one module: `import { debounce } from 'lodash'` puts all of it in the chunk
const BANNED_LODASH = { message: 'import each lodash function from its own module: lodash/<name>.', name: 'lodash' };
const NO_UI = bannedReact('store, services, constants and utils hold no UI: no React.');

export const client = [
  {
    files: ['client/**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    rules: {
      // a .tsx file lives in src/chat, src/components or src/controllers
      'check-file/folder-match-with-fex': ['error', { '*.tsx': '**/src/{chat,components,controllers}/**/' }],
      // the dev tools are declared once, in the package.json of the root: only the tests and the configs import them
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: inFolder('client', '**/*.test.{ts,tsx}', 'test/**', 'e2e/**', '*.config.{js,ts}'),
          packageDir: [CLIENT, ROOT],
        },
      ],
      // The client shares the contract with the API, and nothing else. In src, controllers connect the views to
      // the chat, chat holds the chat logic, components are driven by their props, and the layers below know no UI.
      // Each zone lists what a layer may import, so a new folder is forbidden until a zone allows it.
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: CLIENT,
          zones: [
            {
              from: '../api',
              message: 'the client shares only @cv-assistant/contract with the API.',
              target: '.',
            },
            {
              except: ['./assets', './constants', './controllers', './i18n', './services', './styles', './utils'],
              from: './src',
              message: 'main.tsx imports only controllers, services, styles, i18n, constants and utils.',
              target: './src/main.tsx',
            },
            {
              except: ['./chat', './constants', './hooks', './i18n', './services', './store', './styles', './utils'],
              from: './src',
              message: 'chat holds the chat logic without UI: it imports neither controllers nor components.',
              target: './src/chat',
            },
            {
              except: ['./assets', './components', './constants', './hooks', './i18n', './styles', './utils'],
              from: './src',
              message: 'components are driven by their props: a controller connects them to the chat.',
              target: './src/components',
            },
            {
              from: './test/helpers/store.tsx',
              message: 'components and hooks know no store: their tests render them without one.',
              target: ['./src/components', './src/hooks'],
            },
            {
              except: ['./constants', './hooks', './i18n', './styles', './utils'],
              from: './src',
              message: 'hooks are generic: they import only styles, i18n, constants and utils.',
              target: './src/hooks',
            },
            {
              except: ['./constants', './store', './utils'],
              from: './src',
              message: 'store imports only constants and utils.',
              target: './src/store',
            },
            {
              except: ['./constants', './services', './utils'],
              from: './src',
              message: 'services import only constants and utils.',
              target: './src/services',
            },
            {
              except: ['./constants', './styles', './utils'],
              from: './src',
              message: 'styles import only constants and utils.',
              target: './src/styles',
            },
            {
              except: ['./constants', './i18n', './utils'],
              from: './src',
              message: 'i18n imports only constants and utils.',
              target: './src/i18n',
            },
            {
              except: ['./constants'],
              from: './src',
              message: 'constants import only the contract.',
              target: './src/constants',
            },
            {
              except: ['./utils'],
              from: './src',
              message: 'utils import only the contract.',
              target: './src/utils',
            },
          ],
        },
      ],
    },
    settings: {
      'import-x/resolver-next': [
        createNodeResolver({ alias: { src: [path.join(CLIENT, 'src')] }, extensions: ['.js', '.ts', '.tsx'] }),
      ],
    },
  },
  // react-three-fiber: the JSX props of the three.js objects (args, attach, position…) are unknown to this rule
  {
    files: ['client/src/components/Scene3D/**/*.tsx'],
    rules: { 'react/no-unknown-property': 'off' },
  },
  // A redeclared no-restricted-imports replaces the previous one entirely: each block repeats the bans it keeps.
  // Every file of src: React Compiler memoizes, and lodash comes one function at a time.
  {
    files: ['client/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { paths: [BANNED_MEMOIZATION, BANNED_LODASH] }] },
  },
  // outside Scene3D and the tests: no static import of three.js nor of Scene3D
  {
    files: ['client/src/**/*.{ts,tsx}'],
    ignores: ['client/src/components/Scene3D/**', '**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: [BANNED_MEMOIZATION, BANNED_LODASH], patterns: BANNED_THREE }],
    },
  },
  // store, services, constants and utils hold no UI: banning the whole of react keeps useMemo, useCallback and memo out
  // their tests are not exempt, from react nor from three.js: one that needs three.js as a reference disables the rule
  {
    files: ['client/src/{constants,services,store,utils}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [...NO_UI.paths, BANNED_LODASH], patterns: [...NO_UI.patterns, ...BANNED_THREE] },
      ],
    },
  },
];
