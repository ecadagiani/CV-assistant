/** The rules of the API alone. */
import path from 'node:path';

import { inFolder, ROOT } from './shared.js';

const API = path.join(ROOT, 'api');

export const api = [
  {
    files: ['api/**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    rules: {
      // production installs no devDependencies: only the tests and the configs import them.
      // The dev tools are declared once, in the package.json of the root.
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: inFolder('api', '**/*.test.ts', 'test/**', '*.config.{js,ts}'),
          packageDir: [API, ROOT],
        },
      ],
    },
  },
  // Layers of src: a folder imports only the folders listed below it.
  // startup > chat, routes > controllers > models > infra > utils > config, constants.ts.
  // Every layer may import the contract, the package @cv-assistant/contract.
  {
    files: ['api/src/**/*.{ts,tsx}'],
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: API,
          zones: [
            {
              from: ['src/routes', 'src/startup'],
              message: 'chat imports neither routes nor startup.',
              target: 'src/chat',
            },
            {
              from: ['src/chat', 'src/startup'],
              message: 'routes import neither chat nor startup.',
              target: 'src/routes',
            },
            {
              from: ['src/chat', 'src/routes', 'src/startup'],
              message: 'controllers import only models, infra, utils, config and constants.',
              target: 'src/controllers',
            },
            {
              from: ['src/chat', 'src/controllers', 'src/routes', 'src/startup'],
              message: 'models import only infra, utils, config and constants.',
              target: 'src/models',
            },
            {
              from: ['src/chat', 'src/controllers', 'src/models', 'src/routes', 'src/startup'],
              message: 'infra imports only utils, config and constants: pass it what it needs from above.',
              target: 'src/infra',
            },
            {
              from: ['src/chat', 'src/controllers', 'src/infra', 'src/models', 'src/routes', 'src/startup'],
              message: 'utils import only config and constants.',
              target: 'src/utils',
            },
            {
              except: ['./config', './constants.ts'],
              from: 'src',
              message: 'config, constants.ts and resourceShapes.ts import only each other and the contract.',
              target: ['src/config', 'src/constants.ts', 'src/resourceShapes.ts'],
            },
          ],
        },
      ],
    },
  },
  {
    files: ['api/resources.fixtures/**'],
    rules: { 'check-file/folder-naming-convention': 'off' },
  },
  {
    files: ['api/resources.fixtures/NLU/**'],
    rules: { 'check-file/filename-naming-convention': 'off' }, // Dialogflow names, as in the submodule
  },
  // Key order carries meaning here: MongoDB indexes, $sort and $group keys, Mongoose schema order,
  // and fixtures that mirror the order of the private resources
  {
    files: [
      'api/resources.fixtures/**',
      'api/src/controllers/dbController/**',
      'api/src/controllers/llmController/limiter/index.ts',
      'api/src/models/**',
    ],
    rules: { 'perfectionist/sort-objects': 'off' },
  },
  // Mongoose reads a schema definition from plain objects, where its types name the SchemaTypeOptions class
  {
    files: ['api/src/models/**/*.ts'],
    rules: { '@typescript-eslint/no-unsafe-class-instance-assignment': 'off' },
  },
  // Express takes async route handlers and ignores the promise: each one answers its own errors
  {
    files: ['api/src/routes/**/*.ts'],
    rules: {
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { arguments: false } }],
    },
  },
  // The keys of the resources are ids of the content
  {
    files: ['api/resources.fixtures/**/*.ts'],
    rules: { '@typescript-eslint/naming-convention': 'off' },
  },
  // Tests: next to the code they test (src/**/*.test.ts) or in test/ for integration tests
  {
    files: ['{api,email}/**/*.test.ts'],
    rules: { 'check-file/folder-match-with-fex': ['error', { '*.test.ts': '**/{src,test}/**/' }] },
  },
];
