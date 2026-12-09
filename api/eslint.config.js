import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier/flat';
import checkFile from 'eslint-plugin-check-file';
import { createNodeResolver, importX } from 'eslint-plugin-import-x';
import n from 'eslint-plugin-n';
import perfectionist from 'eslint-plugin-perfectionist';
import security from 'eslint-plugin-security';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import path from 'node:path';
import tseslint from 'typescript-eslint';

const ROOT = path.join(import.meta.dirname, '..');

// import-x reads these globs from the folder ESLint runs in: anchored here, they also hold in an editor opened at the root
const inPackage = (...globs) => globs.map((glob) => path.join(import.meta.dirname, glob));

export default defineConfig([
  globalIgnores([
    'node_modules/',
    'resources/', // private submodule, linted in its own repository
    'client-build/',
    'admin-build/',
  ]),

  // All files
  {
    extends: [
      js.configs.recommended,
      importX.flatConfigs.recommended,
      n.configs['flat/recommended-module'],
      perfectionist.configs['recommended-alphabetical'],
      security.configs.recommended,
    ],
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: { ...globals.node },
      sourceType: 'module',
    },
    plugins: { 'check-file': checkFile },
    rules: {
      // Files and folders
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.ts': 'CAMEL_CASE', '**/*.tsx': 'PASCAL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '**/': 'CAMEL_CASE' }],
      'import-x/no-cycle': ['error', { includeTypes: true }],
      // production installs no devDependencies: only the tests and the configs import them.
      // The dev tools are declared once, in the package.json of the root.
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: inPackage('**/*.test.ts', 'test/**', '*.config.{js,ts}'),
          packageDir: [import.meta.dirname, ROOT],
        },
      ],
      'import-x/no-named-as-default': 'off', // modules export the same value as default and named
      'import-x/no-named-as-default-member': 'off', // i18next.t on the default instance is the documented use
      // another package of the repository is imported by its name, never by a path that leaves this one
      'import-x/no-relative-packages': 'error',
      'import-x/no-self-import': 'error',
      'import-x/no-useless-path-segments': 'error',
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'n/no-extraneous-import': 'off',
      'n/no-missing-import': 'off',
      'n/no-unpublished-import': 'off',
      'perfectionist/sort-classes': 'off',
      'perfectionist/sort-modules': 'off',

      // Too many false positives: flags every obj[key]
      'security/detect-object-injection': 'off',
    },
    settings: {
      'import-x/resolver-next': [createNodeResolver({ conditionNames: ['fixtures', 'node', 'import', 'default'] })],
      node: { version: '>=20.19.0' },
    },
  },

  // Layers of src: a folder imports only the folders listed below it.
  // startup > chat, routes > controllers > models > infra > utils > config, constants.ts.
  // Every layer may import the contract, the package @cv-assistant/contract.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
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

  // Configuration files at the root of the package
  {
    files: ['*.config.{js,ts}'],
    rules: {
      'check-file/filename-naming-convention': 'off',
      'n/no-unsupported-features/node-builtins': 'off', // dev tooling, run on the Node.js of CI
    },
  },
  {
    files: ['resources.fixtures/**'],
    rules: { 'check-file/folder-naming-convention': 'off' },
  },
  {
    files: ['resources.fixtures/NLU/**'],
    rules: { 'check-file/filename-naming-convention': 'off' }, // Dialogflow names, as in the submodule
  },

  // Key order carries meaning here: MongoDB indexes, $sort and $group keys, Mongoose schema order,
  // and fixtures that mirror the order of the private resources
  {
    files: [
      'resources.fixtures/**',
      'src/controllers/dbController/**',
      'src/controllers/llmController/limiter/index.ts',
      'src/models/**',
    ],
    rules: { 'perfectionist/sort-objects': 'off' },
  },

  // TypeScript only: a JavaScript file is refused. This file is the exception: ESLint needs an extra loader
  // (jiti) to read a TypeScript config, and its plugins ship incomplete types.
  {
    files: ['**/*.{js,jsx,mjs,cjs}'],
    ignores: ['eslint.config.js'],
    rules: { 'check-file/filename-blocklist': ['error', { '**/*.{js,jsx,mjs,cjs}': '*.ts' }] },
  },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },

  // TypeScript: strictest typed rules
  {
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      importX.flatConfigs.typescript,
    ],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { format: ['camelCase'], leadingUnderscore: 'allow', selector: 'default' },
        { format: ['camelCase', 'UPPER_CASE', 'PascalCase'], selector: 'variable' },
        { format: ['camelCase', 'PascalCase'], selector: 'function' },
        { format: ['PascalCase'], selector: 'typeLike' },
        { format: null, modifiers: ['requiresQuotes'], selector: 'property' },
        // MongoDB's _id
        { filter: { match: true, regex: '^_id$' }, format: null, selector: 'property' },
        { format: ['camelCase', 'UPPER_CASE', 'PascalCase'], selector: 'property' },
        { format: ['camelCase', 'UPPER_CASE'], selector: 'objectLiteralMethod' },
        { filter: { match: true, regex: '^_$' }, format: null, selector: 'import' }, // lodash
        { format: ['camelCase', 'PascalCase', 'UPPER_CASE'], selector: 'import' },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      // A default case also handles the stored values that the type does not list
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      'import-x/consistent-type-specifier-style': ['error', 'prefer-top-level'],
    },
  },

  // Mongoose reads a schema definition from plain objects, where its types name the SchemaTypeOptions class
  {
    files: ['src/models/**/*.ts'],
    rules: { '@typescript-eslint/no-unsafe-class-instance-assignment': 'off' },
  },

  // Express takes async route handlers and ignores the promise: each one answers its own errors
  {
    files: ['src/routes/**/*.ts'],
    rules: {
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { arguments: false } }],
    },
  },

  // The keys of the resources are ids of the content
  {
    files: ['resources.fixtures/**/*.ts'],
    rules: { '@typescript-eslint/naming-convention': 'off' },
  },

  // Tests: next to the code they test (src/**/*.test.ts) or in test/ for integration tests
  {
    extends: [vitest.configs.recommended],
    files: ['**/*.test.ts'],
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/folder-match-with-fex': ['error', { '*.test.ts': '{src,test}/**/' }],
      'vitest/consistent-test-it': ['error', { fn: 'it' }],
      'vitest/no-conditional-tests': 'error',
      'vitest/prefer-strict-equal': 'error',
    },
  },

  // The admin API: 200 lines of code per file, tests included
  {
    files: ['src/routes/adminRoute/**', 'src/controllers/adminController/**', 'test/integration/admin*.test.ts'],
    rules: { 'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }] },
  },

  // Formatting is Prettier's job
  prettier,
]);
