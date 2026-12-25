/** The rules of the admin alone: its layers, Mantine behind src/ui, and the folders that hold no UI. */
import { createNodeResolver } from 'eslint-plugin-import-x';
import { readdirSync } from 'node:fs';
import path from 'node:path';

import { BANNED_MEMOIZATION, bannedReact } from './react.js';
import { inFolder, ROOT } from './shared.js';

const ADMIN = path.join(ROOT, 'admin');
// Mantine stays behind our components: replacing the design system means rewriting src/ui only
const BANNED_MANTINE = {
  group: ['@mantine/*'],
  message: 'only src/ui imports Mantine: use or write a component of src/ui.',
};
const NO_UI = bannedReact('services and utils hold no UI: no React.');

export const admin = [
  {
    files: ['admin/**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    rules: {
      'check-file/folder-match-with-fex': ['error', { '*.tsx': '**/src/{app,collections,features,ui}/**/' }],
      // the dev tools are declared once, in the package.json of the root: only the tests and the configs import them
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: inFolder('admin', '**/*.test.{ts,tsx}', 'test/**', 'e2e/**', '*.config.{js,ts}'),
          packageDir: [ADMIN, ROOT],
        },
      ],
      // The admin shares the contract with the API, and nothing else. In src, from top to bottom: app chooses the screen,
      // features are the screens, collections holds the descriptors that they read, ui holds the generic components and
      // alone sees Mantine, hooks and services talk to the API, and utils know no UI.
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
              except: ['./app'],
              from: './src',
              message: 'main.tsx imports only app.',
              target: './src/main.tsx',
            },
            {
              except: ['./app', './collections', './features', './hooks', './services', './ui', './utils'],
              from: './src',
              message: 'app chooses the screen.',
              target: './src/app',
            },
            ...readdirSync(path.join(ADMIN, 'src/features')).map((feature) => ({
              except: ['./collections', `./features/${feature}`, './hooks', './services', './ui', './utils'],
              from: './src',
              message: 'a feature imports no other feature: app chooses between them.',
              target: `./src/features/${feature}`,
            })),
            {
              except: ['./collections', './hooks', './services', './ui', './utils'],
              from: './src',
              message: 'a collection is described as data: it knows no screen.',
              target: './src/collections',
            },
            {
              except: ['./hooks', './ui', './utils'],
              from: './src',
              message: 'ui is driven by its props: a feature connects it to the API.',
              target: './src/ui',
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
  // a descriptor is data, not a component: its file is in camelCase, even with JSX
  {
    files: ['admin/src/collections/*.{ts,tsx}'],
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx}': 'CAMEL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
    },
  },
  // Outside src/ui, no Mantine
  {
    files: ['admin/src/**/*.{ts,tsx}'],
    ignores: ['admin/src/ui/**'],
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
