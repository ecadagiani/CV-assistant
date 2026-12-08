import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier/flat';
import checkFile from 'eslint-plugin-check-file';
import { createNodeResolver, importX } from 'eslint-plugin-import-x';
import n from 'eslint-plugin-n';
import perfectionist from 'eslint-plugin-perfectionist';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import security from 'eslint-plugin-security';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores([
    'node_modules/',
    'resources/', // private submodule, linted in its own repository
    'client-build/',
    '.adminjs/',
    'src/react-email/dist/',
    'src/admin/static/',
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
      'import-x/no-extraneous-dependencies': 'error',
      'import-x/no-named-as-default': 'off', // modules export the same value as default and named
      'import-x/no-named-as-default-member': 'off', // i18next.t on the default instance is the documented use
      'import-x/no-self-import': 'error',
      'import-x/no-unresolved': ['error', { ignore: ['/react-email/dist/'] }], // built by email:build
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
  // startup > chat, routes, admin > controllers > react-email, models > infra > utils > config, constants.ts > contract
  // admin/components is browser code that AdminJS bundles: it stands apart from the rest of admin, which is server code.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
          zones: [
            {
              from: ['src/admin', 'src/routes', 'src/startup'],
              message: 'chat imports neither routes, admin nor startup.',
              target: 'src/chat',
            },
            {
              from: ['src/admin', 'src/chat', 'src/startup'],
              message: 'routes import neither chat, admin nor startup.',
              target: 'src/routes',
            },
            {
              from: ['src/chat', 'src/routes', 'src/startup'],
              message: 'admin imports neither chat, routes nor startup.',
              target: 'src/admin',
            },
            {
              except: ['./admin/components', './utils/restructureObject'],
              from: 'src',
              message:
                'admin components run in the browser: they import only each other and restructureObject, or the server code ends up in the bundle.',
              target: 'src/admin/components',
            },
            {
              from: 'src/admin/components',
              message: 'the rest of admin names a component by its id in components.ts, never by an import.',
              target: ['src/admin/*.ts', 'src/admin/!(components)/**'],
            },
            {
              from: ['src/admin', 'src/chat', 'src/routes', 'src/startup'],
              message: 'controllers import only react-email, models, infra, utils, config and constants.',
              target: 'src/controllers',
            },
            {
              from: [
                'src/admin',
                'src/chat',
                'src/controllers',
                'src/infra',
                'src/models',
                'src/routes',
                'src/startup',
                'src/utils',
              ],
              message: 'react-email imports only config.',
              target: 'src/react-email',
            },
            {
              from: ['src/admin', 'src/chat', 'src/controllers', 'src/react-email', 'src/routes', 'src/startup'],
              message: 'models import only infra, utils, config and constants.',
              target: 'src/models',
            },
            {
              from: [
                'src/admin',
                'src/chat',
                'src/controllers',
                'src/models',
                'src/react-email',
                'src/routes',
                'src/startup',
              ],
              message: 'infra imports only utils, config and constants: pass it what it needs from above.',
              target: 'src/infra',
            },
            {
              from: [
                'src/admin',
                'src/chat',
                'src/controllers',
                'src/infra',
                'src/models',
                'src/react-email',
                'src/routes',
                'src/startup',
              ],
              message: 'utils import only config and constants.',
              target: 'src/utils',
            },
            {
              except: ['./config', './constants.ts', './contract'],
              from: 'src',
              message: 'config, constants.ts and resourceShapes.ts import only each other and the contract.',
              target: ['src/config', 'src/constants.ts', 'src/resourceShapes.ts'],
            },
            {
              except: ['./contract'],
              from: 'src',
              message: 'the contract imports nothing: the client bundles it as it is.',
              target: 'src/contract',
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
    files: ['resources.fixtures/**', 'src/react-email/**'],
    rules: { 'check-file/folder-naming-convention': 'off' },
  },
  {
    files: ['resources.fixtures/NLU/**'],
    rules: { 'check-file/filename-naming-convention': 'off' }, // Dialogflow names, as in the submodule
  },

  // Key order carries meaning here: MongoDB indexes, $sort and $group keys, Mongoose schema
  // and AdminJS display order, and fixtures that mirror the order of the private resources
  {
    files: [
      'resources.fixtures/**',
      'src/admin/admin.ts',
      'src/admin/resource*/*.ts',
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
  {
    extends: [react.configs.flat.recommended, reactHooks.configs.flat.recommended],
    files: ['src/admin/components/**/*.tsx', 'src/react-email/**/*.tsx'],
    languageOptions: {
      globals: { ...globals.browser },
    },
    rules: {
      'react-hooks/exhaustive-deps': 'error',
      'react/prop-types': 'off',
    },
    settings: { react: { version: '18.3' } },
  },
  {
    // Bundled by AdminJS, which provides the design system
    files: ['src/admin/**/*.{ts,tsx}'],
    settings: {
      'import-x/core-modules': ['@adminjs/design-system', '@adminjs/design-system/styled-components'],
    },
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

  // AdminJS resources: isTitle is deprecated but still what marks the title of a record, and the filter
  // properties of the messages are named after the AdminJS filter they feed
  {
    files: ['src/admin/resource*/*.ts'],
    rules: { '@typescript-eslint/no-deprecated': 'off' },
  },
  {
    files: ['src/admin/resourceMessage/message.ts'],
    rules: { '@typescript-eslint/naming-convention': 'off' },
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

  // Formatting is Prettier's job
  prettier,
]);
