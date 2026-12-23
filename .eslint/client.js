/** The rules of the client alone: its layers. What its code never writes is in clientBans.js. */
import { createNodeResolver } from 'eslint-plugin-import-x';
import path from 'node:path';

import { inFolder, ROOT } from './shared.js';

const CLIENT = path.join(ROOT, 'client');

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
              except: ['./assets', './components', './constants', './head', './hooks', './i18n', './styles', './utils'],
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
              except: ['./constants', './head/types.ts', './styles', './utils'],
              from: './src',
              message: 'styles import only constants, utils and the types of the head.',
              target: './src/styles',
            },
            {
              except: ['./head'],
              from: './src',
              message: 'the head is an engine that knows nothing of the chat: it imports only itself.',
              target: './src/head',
            },
            {
              except: ['./types.ts'],
              from: './src/head',
              message: 'only src/components/HeadCanvas runs the head: the others import src/head/types alone.',
              target: ['./src/components/!(HeadCanvas)/**', './src/controllers'],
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
  // The texts: a key is a sentence, or a name that i18next completes with its context (eventDuration_YearOne)
  {
    files: ['client/src/i18n/{en,fr}/*.ts'],
    rules: { '@typescript-eslint/naming-convention': 'off' },
  },
];
