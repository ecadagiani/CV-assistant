import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier/flat';
import checkFile from 'eslint-plugin-check-file';
import compat from 'eslint-plugin-compat';
import { createNodeResolver, importX } from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import perfectionist from 'eslint-plugin-perfectionist';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import security from 'eslint-plugin-security';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import path from 'node:path';
import tseslint from 'typescript-eslint';

import reactCompiler from './.eslint/reactCompiler.ts';

export default defineConfig([
  globalIgnores(['node_modules/', 'dist/', 'e2e/dist/', 'playwright-report/', 'test-results/']),

  // All files
  {
    extends: [
      js.configs.recommended,
      importX.flatConfigs.recommended,
      importX.flatConfigs.react,
      react.configs.flat.recommended,
      react.configs.flat['jsx-runtime'],
      jsxA11y.flatConfigs.recommended,
      compat.configs['flat/recommended'],
      perfectionist.configs['recommended-alphabetical'],
      reactHooks.configs.flat['recommended-latest'],
      security.configs.recommended,
    ],
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: { ...globals.browser },
      sourceType: 'module',
    },
    plugins: { 'check-file': checkFile, 'react-refresh': reactRefresh },
    rules: {
      // Files and folders: a component or a controller is a PascalCase folder with index.tsx and styles.ts
      'check-file/filename-naming-convention': [
        'error',
        { '**/!(index).tsx': 'PASCAL_CASE', '**/*.ts': 'CAMEL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-match-with-fex': ['error', { '*.tsx': 'src/{chat,components,controllers}/**/' }],
      'check-file/folder-naming-convention': [
        'error',
        {
          'src/!(components|controllers)/**/': 'CAMEL_CASE',
          'src/components/*/': 'PASCAL_CASE',
          'src/controllers/*/': 'PASCAL_CASE',
        },
      ],

      // Imports
      'import-x/no-cycle': ['error', { includeTypes: true }],
      'import-x/no-extraneous-dependencies': 'error',
      'import-x/no-named-as-default': 'off', // modules export the same value as default and named
      'import-x/no-named-as-default-member': 'off',
      // The client shares the contract with the API, and nothing else. In src, controllers connect the views to
      // the chat, chat holds the chat logic, components are driven by their props, and the layers below know no UI.
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
          zones: [
            {
              except: ['./src/contract'],
              from: '../api',
              message: 'the client imports only api/src/contract, through contract/*.',
              target: '.',
            },
            {
              from: ['./src/chat', './src/components', './src/hooks', './src/store'],
              message: 'main.tsx imports only controllers, services, styles, i18n, constants and utils.',
              target: './src/main.tsx',
            },
            {
              from: ['./src/components', './src/controllers'],
              message: 'chat holds the chat logic without UI: it imports neither controllers nor components.',
              target: './src/chat',
            },
            {
              from: ['./src/chat', './src/controllers', './src/services', './src/store'],
              message: 'components are driven by their props: a controller connects them to the chat.',
              target: './src/components',
            },
            {
              from: ['./src/chat', './src/components', './src/controllers', './src/services', './src/store'],
              message: 'hooks are generic: they import only styles, i18n, constants and utils.',
              target: './src/hooks',
            },
            {
              from: [
                './src/assets',
                './src/chat',
                './src/components',
                './src/controllers',
                './src/hooks',
                './src/i18n',
                './src/services',
                './src/styles',
              ],
              message: 'store imports only constants and utils.',
              target: './src/store',
            },
            {
              from: [
                './src/assets',
                './src/chat',
                './src/components',
                './src/controllers',
                './src/hooks',
                './src/i18n',
                './src/store',
                './src/styles',
              ],
              message: 'services import only constants and utils.',
              target: './src/services',
            },
            {
              from: [
                './src/assets',
                './src/chat',
                './src/components',
                './src/controllers',
                './src/hooks',
                './src/i18n',
                './src/services',
                './src/store',
              ],
              message: 'styles import only constants and utils.',
              target: './src/styles',
            },
            {
              from: [
                './src/assets',
                './src/chat',
                './src/components',
                './src/controllers',
                './src/hooks',
                './src/services',
                './src/store',
                './src/styles',
              ],
              message: 'i18n imports only constants and utils.',
              target: './src/i18n',
            },
            {
              from: [
                './src/assets',
                './src/chat',
                './src/components',
                './src/controllers',
                './src/hooks',
                './src/i18n',
                './src/services',
                './src/store',
                './src/styles',
                './src/utils',
              ],
              message: 'constants import only contract/*.',
              target: './src/constants',
            },
            {
              from: [
                './src/assets',
                './src/chat',
                './src/components',
                './src/constants',
                './src/controllers',
                './src/hooks',
                './src/i18n',
                './src/services',
                './src/store',
                './src/styles',
              ],
              message: 'utils import only contract/*.',
              target: './src/utils',
            },
          ],
        },
      ],
      'import-x/no-self-import': 'error',
      'import-x/no-useless-path-segments': 'error',

      // Size and nesting
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],

      // Sorting: imports, named imports and exports, object keys, types, JSX props
      'perfectionist/sort-classes': 'off',
      'perfectionist/sort-imports': ['error', { internalPattern: ['^src/', '^contract/'] }],
      'perfectionist/sort-modules': 'off',

      // React
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // Too many false positives: flags every obj[key]
      'security/detect-object-injection': 'off',
    },
    settings: {
      // contract/* is api/src/contract: without this, no-extraneous-dependencies asks for the api package
      'import-x/internal-regex': '^contract/',
      'import-x/resolver-next': [
        createNodeResolver({
          alias: {
            contract: [path.resolve(import.meta.dirname, '../api/src/contract')],
            src: [path.resolve(import.meta.dirname, 'src')],
          },
          extensions: ['.js', '.ts', '.tsx'],
        }),
      ],
      react: { version: '19.3' },
    },
  },
  // react-three-fiber: the JSX props of the three.js objects (args, attach, position…) are unknown to this rule
  {
    files: ['src/components/Scene3D/**/*.tsx'],
    rules: { 'react/no-unknown-property': 'off' },
  },
  {
    files: ['src/main.tsx'],
    rules: { 'check-file/filename-naming-convention': 'off', 'check-file/folder-match-with-fex': 'off' },
  },

  // Configuration files, run by Node.js
  {
    files: ['*.config.{js,ts}'],
    languageOptions: { globals: { ...globals.node } },
    rules: { 'check-file/filename-naming-convention': 'off', 'compat/compat': 'off' },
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
        { format: ['camelCase', 'UPPER_CASE', 'PascalCase'], selector: 'property' },
        { format: ['camelCase', 'PascalCase'], selector: 'import' },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      // `const { noDelay, ...body } = message` is how a message loses the keys the store does not keep
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // Numbers are interpolated in CSS (styled-components) on every other line
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'import-x/consistent-type-specifier-style': ['error', 'prefer-top-level'],
      'react/display-name': 'off',
      'react/prop-types': 'off', // props are typed
    },
  },

  // Tests: next to the code they test
  {
    extends: [vitest.configs.recommended],
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'vitest/consistent-test-it': ['error', { fn: 'it' }],
      'vitest/no-conditional-tests': 'error',
      'vitest/prefer-strict-equal': 'error',
    },
  },

  // Tests and their helpers: camelCase files, JSX outside the component folders
  {
    files: ['**/*.test.{ts,tsx}', 'test/**/*.{ts,tsx}'],
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx}': 'CAMEL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-match-with-fex': [
        'error',
        { '*.{ts,tsx}': '{src,test,.eslint}/**/', '*.test.{ts,tsx}': '{src,.eslint}/**/' },
      ],
    },
  },

  // Every component and hook must be optimized by React Compiler, as the build compiles them
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*.d.ts'],
    plugins: { 'react-compiler': reactCompiler },
    rules: { 'react-compiler/compiled': 'error' },
  },
  // and it memoizes them: no manual memoization
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              importNames: ['useMemo', 'useCallback', 'memo'],
              message: 'React Compiler memoizes: write the plain value or function.',
              name: 'react',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          message: 'React Compiler memoizes: write the plain value or function.',
          selector: 'MemberExpression[object.name="React"][property.name=/^(memo|useMemo|useCallback)$/]',
        },
      ],
    },
  },
  // store, services, constants and utils hold no UI: no React. This block replaces the paths of the one above for
  // these folders: banning the whole of react keeps useMemo, useCallback and memo out.
  {
    files: ['src/{constants,services,store,utils}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { message: 'store, services, constants and utils hold no UI: no React.', name: 'react' },
            { message: 'store, services, constants and utils hold no UI: no React.', name: 'react-dom' },
          ],
          patterns: [{ group: ['react-dom/*'], message: 'store, services, constants and utils hold no UI: no React.' }],
        },
      ],
    },
  },

  // Formatting is Prettier's job
  prettier,
]);
