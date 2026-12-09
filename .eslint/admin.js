/** The rules of the admin alone: its layers, Mantine behind src/components, and the folders that hold no UI. */
import { createNodeResolver } from 'eslint-plugin-import-x';
import path from 'node:path';

import { BANNED_MEMOIZATION, bannedReact } from './react.js';
import { inFolder, ROOT } from './shared.js';

const ADMIN = path.join(ROOT, 'admin');
// Mantine stays behind our components: replacing the design system means rewriting src/components only
const BANNED_MANTINE = {
  group: ['@mantine/*'],
  message: 'Only src/components imports Mantine: use or write a component of src/components.',
};
const NO_UI = bannedReact('services and utils hold no UI: no React.');

export const admin = [
  {
    files: ['admin/**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    rules: {
      // a .tsx file lives in src/components, src/controllers or src/resources
      'check-file/folder-match-with-fex': ['error', { '*.tsx': '**/src/{components,controllers,resources}/**/' }],
      // the dev tools are declared once, in the package.json of the root: only the tests and the configs import them
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: inFolder('admin', '**/*.test.{ts,tsx}', 'test/**', 'e2e/**', '*.config.{js,ts}'),
          packageDir: [ADMIN, ROOT],
        },
      ],
      // The admin shares the contract with the API, and nothing else. In src, controllers are the screens,
      // resources describe each collection, components are driven by their props and alone see Mantine, hooks
      // and services talk to the API, and utils know no UI.
      // Each zone lists what a layer may import, so a new folder is forbidden until a zone allows it.
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: ADMIN,
          zones: [
            {
              from: '../api',
              message: 'the admin shares only @cv-assistant/contract with the API.',
              target: '.',
            },
            {
              except: ['./controllers'],
              from: './src',
              message: 'main.tsx imports only controllers.',
              target: './src/main.tsx',
            },
            {
              except: ['./components', './controllers', './hooks', './resources', './services', './utils'],
              from: './src',
              message: 'controllers import components, hooks, resources, services and utils.',
              target: './src/controllers',
            },
            {
              except: ['./components', './hooks', './resources', './services', './utils'],
              from: './src',
              message: 'resources describe the collections: they import neither controllers nor main.tsx.',
              target: './src/resources',
            },
            {
              except: ['./components', './hooks', './utils'],
              from: './src',
              message: 'components are driven by their props: a controller connects them to the API.',
              target: './src/components',
            },
            {
              except: ['./hooks', './services', './utils'],
              from: './src',
              message: 'hooks import only services and utils.',
              target: './src/hooks',
            },
            {
              except: ['./services', './utils'],
              from: './src',
              message: 'services import only utils.',
              target: './src/services',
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
        createNodeResolver({ alias: { src: [path.join(ADMIN, 'src')] }, extensions: ['.js', '.ts', '.tsx'] }),
      ],
    },
  },
  // a resource is a camelCase file, or a camelCase folder of camelCase files, whatever its extension
  {
    files: ['admin/src/resources/**/*.{ts,tsx}'],
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx}': 'CAMEL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
    },
  },
  // Outside src/components, no Mantine
  {
    files: ['admin/src/**/*.{ts,tsx}'],
    ignores: ['admin/src/components/**'],
    rules: { 'no-restricted-imports': ['error', { paths: [BANNED_MEMOIZATION], patterns: [BANNED_MANTINE] }] },
  },
  // services and utils hold no UI: banning the whole of react keeps useMemo, useCallback and memo out
  {
    files: ['admin/src/{services,utils}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: NO_UI.paths, patterns: [...NO_UI.patterns, BANNED_MANTINE] }],
    },
  },
];
