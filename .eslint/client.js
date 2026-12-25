/** The rules of the client alone: its layers. What its code never writes is in clientBans.js. */
import { createNodeResolver } from 'eslint-plugin-import-x';
import { readdirSync } from 'node:fs';
import path from 'node:path';

import { inFolder, ROOT } from './shared.js';

const CLIENT = path.join(ROOT, 'client');
/** What a feature may import, besides itself. */
const FEATURE_IMPORTS = [
  './answers',
  './chat',
  './constants',
  './hooks',
  './i18n',
  './services',
  './store',
  './styles',
  './ui',
  './utils',
];

export const client = [
  {
    files: ['client/**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    rules: {
      'check-file/folder-match-with-fex': ['error', { '*.tsx': '**/src/{answers,app,chat,features,ui}/**/' }],
      // the dev tools are declared once, in the package.json of the root: only the tests and the configs import them
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: inFolder('client', '**/*.test.{ts,tsx}', 'test/**', 'e2e/**', '*.config.{js,ts}'),
          packageDir: [CLIENT, ROOT],
        },
      ],
      // The client shares the contract with the API, and nothing else. In src, from top to bottom: app puts the features
      // together, a feature connects the views to the chat, answers are the views of what the assistant sends, ui holds
      // the generic components, chat is the logic of the chat without UI, and the layers below know neither.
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
              except: ['./app', './i18n', './services', './styles'],
              from: './src',
              message: 'main.tsx imports only app, services, styles and i18n.',
              target: './src/main.tsx',
            },
            {
              except: ['./app', './features', ...FEATURE_IMPORTS],
              from: './src',
              message: 'app puts the features together: the engine of the head loads after the first text.',
              target: './src/app',
            },
            ...readdirSync(path.join(CLIENT, 'src/features')).map((feature) => ({
              except: [...FEATURE_IMPORTS, `./features/${feature}`, ...(feature === 'head' ? ['./headEngine'] : [])],
              from: './src',
              message: 'a feature imports no other feature: app puts them together.',
              target: `./src/features/${feature}`,
            })),
            {
              except: ['./answers', './constants', './hooks', './i18n', './styles', './ui', './utils'],
              from: './src',
              message: 'answers are driven by their props: a feature connects them to the chat.',
              target: './src/answers',
            },
            {
              except: ['./constants', './hooks', './i18n', './styles', './ui', './utils'],
              from: './src',
              message: 'ui is generic: it knows neither the chat nor its answers.',
              target: './src/ui',
            },
            {
              except: ['./chat', './constants', './hooks', './i18n', './services', './store', './styles', './utils'],
              from: './src',
              message: 'chat holds the logic of the chat without UI.',
              target: './src/chat',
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
              except: ['./constants', './headEngine/types.ts', './styles', './utils'],
              from: './src',
              message: 'styles import only constants, utils and the types of the head.',
              target: './src/styles',
            },
            {
              except: ['./headEngine'],
              from: './src',
              message: 'the engine of the head knows nothing of the chat: it imports only itself.',
              target: './src/headEngine',
            },
            {
              except: ['./types.ts'],
              from: './src/headEngine',
              message: 'only HeadCanvas runs the engine of the head: the others import its types alone.',
              target: ['./src/styles', './src/features/head/*'],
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
