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

const ROOT = path.join(import.meta.dirname, '..');

// import-x reads these globs from the folder ESLint runs in: anchored here, they also hold in an editor opened at the root
const inPackage = (...globs) => globs.map((glob) => path.join(import.meta.dirname, glob));

const MEMOIZATION_MESSAGE = 'React Compiler memoizes: write the plain value or function.';
// React Compiler memoizes components and hooks: no manual memoization
const BANNED_MEMOIZATION = {
  importNames: ['useMemo', 'useCallback', 'memo'],
  message: MEMOIZATION_MESSAGE,
  name: 'react',
};
// Mantine stays behind our components: replacing the design system means rewriting src/components only
const BANNED_MANTINE = {
  group: ['@mantine/*'],
  message: 'Only src/components imports Mantine: use or write a component of src/components.',
};
const NO_UI_MESSAGE = 'services and utils hold no UI: no React.';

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
      // Files and folders: a component or a controller is a PascalCase folder with index.tsx
      'check-file/filename-naming-convention': [
        'error',
        { '**/!(index).tsx': 'PASCAL_CASE', '**/*.ts': 'CAMEL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-match-with-fex': ['error', { '*.tsx': 'src/{components,controllers,resources}/**/' }],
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
      // the dev tools are declared once, in the package.json of the root: only the tests and the configs import them
      'import-x/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: inPackage('**/*.test.{ts,tsx}', 'test/**', 'e2e/**', '.eslint/**', '*.config.{js,ts}'),
          packageDir: [import.meta.dirname, ROOT],
        },
      ],
      'import-x/no-named-as-default': 'off', // modules export the same value as default and named
      'import-x/no-named-as-default-member': 'off',
      // another package of the repository is imported by its name, never by a path that leaves this one
      'import-x/no-relative-packages': 'error',
      // The admin shares the contract with the API, and nothing else. In src, controllers are the screens,
      // resources describe each collection, components are driven by their props and alone see Mantine, hooks
      // and services talk to the API, and utils know no UI.
      // Each zone lists what a layer may import, so a new folder is forbidden until a zone allows it.
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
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
      'import-x/no-self-import': 'error',
      'import-x/no-useless-path-segments': 'error',

      // Size and nesting: src, e2e and test have a lower limit below
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],

      // Sorting: imports, named imports and exports, object keys, types, JSX props
      'perfectionist/sort-classes': 'off',
      'perfectionist/sort-imports': ['error', { internalPattern: ['^src/', '^@cv-assistant/'] }],
      'perfectionist/sort-modules': 'off',

      // React
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // Too many false positives: flags every obj[key]
      'security/detect-object-injection': 'off',
    },
    settings: {
      'import-x/resolver-next': [
        createNodeResolver({
          alias: {
            src: [path.resolve(import.meta.dirname, 'src')],
          },
          extensions: ['.js', '.ts', '.tsx'],
        }),
      ],
      react: { version: '19.3' },
    },
  },
  // the code of the app and its tests stay short, tests included
  {
    files: ['src/**/*.{ts,tsx}', 'e2e/**/*.ts', 'test/**/*.{ts,tsx}'],
    rules: { 'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['src/main.tsx'],
    rules: { 'check-file/filename-naming-convention': 'off', 'check-file/folder-match-with-fex': 'off' },
  },
  // a resource is a camelCase file, or a camelCase folder of camelCase files, whatever its extension
  {
    files: ['src/resources/**/*.{ts,tsx}'],
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx}': 'CAMEL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
    },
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
      // `const { _id, ...fields } = doc` is how an object loses the keys it does not keep
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // `${line}:${column}` and other numbers in template literals need no String()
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
  // and it memoizes them: no manual memoization. Outside src/components, no Mantine either.
  // A redeclared no-restricted-imports replaces the previous one entirely: each block below repeats the bans it keeps.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: [BANNED_MEMOIZATION], patterns: [BANNED_MANTINE] }],
      'no-restricted-syntax': [
        'error',
        {
          message: MEMOIZATION_MESSAGE,
          selector: 'MemberExpression[object.name="React"][property.name=/^(memo|useMemo|useCallback)$/]',
        },
      ],
    },
  },
  // src/components wraps Mantine
  {
    files: ['src/components/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { paths: [BANNED_MEMOIZATION] }] },
  },
  // services and utils hold no UI: banning the whole of react keeps useMemo, useCallback and memo out
  {
    files: ['src/{services,utils}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { message: NO_UI_MESSAGE, name: 'react' },
            { message: NO_UI_MESSAGE, name: 'react-dom' },
          ],
          patterns: [{ group: ['react-dom/*'], message: NO_UI_MESSAGE }, BANNED_MANTINE],
        },
      ],
    },
  },

  // Formatting is Prettier's job
  prettier,
]);
