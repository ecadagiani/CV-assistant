/** The code run by Node.js: the API, the contract, the emails, and the tools of the root. */
import { createNodeResolver } from 'eslint-plugin-import-x';
import n from 'eslint-plugin-n';
import globals from 'globals';
import path from 'node:path';

import { inFolder, ROOT } from './shared.js';

const TOOLS = ['*.config.{js,ts}', '.eslint/**/*.{js,ts}'];

export const node = [
  {
    extends: [n.configs['flat/recommended-module']],
    files: ['{api,contract,email}/**/*.{js,jsx,mjs,cjs,ts,tsx}', ...TOOLS],
    languageOptions: { globals: { ...globals.node } },
    rules: {
      'n/no-extraneous-import': 'off',
      'n/no-missing-import': 'off',
      'n/no-unpublished-import': 'off',
    },
    settings: {
      'import-x/resolver-next': [createNodeResolver({ conditionNames: ['fixtures', 'node', 'import', 'default'] })],
      node: { version: '>=24.0.0' },
    },
  },
  // Files and folders
  {
    files: ['{api,contract,email}/**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.ts': 'CAMEL_CASE', '**/*.tsx': 'PASCAL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '**/': 'CAMEL_CASE' }],
    },
  },
  {
    files: ['{api,contract,email}/**/*.{ts,tsx}'],
    rules: {
      // A default case also handles the stored values that the type does not list
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
    },
  },
  // Tests: next to the code they test (src/**/*.test.ts) or in test/ for integration tests
  {
    files: ['{api,email}/**/*.test.ts'],
    rules: { 'check-file/folder-match-with-fex': ['error', { '*.test.ts': '**/{src,test}/**/' }] },
  },
  // Configuration files of a package, and the tools of the root
  {
    files: ['{api,contract,email}/*.config.{js,ts}', ...TOOLS],
    rules: {
      'check-file/filename-naming-convention': 'off',
      'n/no-unsupported-features/node-builtins': 'off', // dev tooling, run on the Node.js of CI
      'security/detect-non-literal-fs-filename': 'off', // a tool reads the files of its own repository
    },
  },
  // The tools of the root are dev tools: the root package.json declares what they import
  {
    files: TOOLS,
    rules: { 'import-x/no-extraneous-dependencies': ['error', { packageDir: [ROOT] }] },
  },
];

export const contract = [
  {
    files: ['contract/**/*.ts'],
    rules: {
      'import-x/no-extraneous-dependencies': [
        'error',
        { devDependencies: inFolder('contract', '**/*.test.ts'), packageDir: [path.join(ROOT, 'contract'), ROOT] },
      ],
    },
  },
  {
    files: ['contract/**/*.ts'],
    ignores: ['contract/**/*.test.ts'],
    rules: {
      // the client and the admin bundle the contract as it is: a package would weigh on both, but its types do not
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              allowTypeImports: true,
              message: 'the contract imports only its own files, and types.',
              regex: '^(?!\\./[^/]+$)',
            },
          ],
        },
      ],
    },
  },
];

export const email = [
  {
    files: ['email/**/*.{ts,tsx}'],
    rules: {
      // React and React Email are dev tools here: the API reads dist/, and production installs none of them
      'import-x/no-extraneous-dependencies': ['error', { packageDir: [path.join(ROOT, 'email'), ROOT] }],
      // the build is a static file: the emails import nothing of the API, the client or the admin
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              message: 'an email imports only its own files and its packages.',
              regex: '^(\\.\\./)+(admin|api|client)/',
            },
          ],
        },
      ],
    },
  },
  // the react-email CLI names its folder
  {
    files: ['email/emails/**'],
    rules: { 'check-file/folder-naming-convention': 'off' },
  },
];
