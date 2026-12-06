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
    files: ['**/*.{js,jsx,ts}'],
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
        { '**/*.{js,ts}': 'CAMEL_CASE', '**/*.jsx': 'PASCAL_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '**/': 'CAMEL_CASE' }],

      // Imports: import-x resolves them, n checks the Node.js version
      'import-x/no-cycle': 'error',
      'import-x/no-extraneous-dependencies': 'error',
      'import-x/no-named-as-default': 'off', // modules export the same value as default and named
      'import-x/no-named-as-default-member': 'off', // i18next.t on the default instance is the documented use
      'import-x/no-self-import': 'error',
      'import-x/no-unresolved': ['error', { ignore: ['/react-email/dist/'] }], // built by email:build
      'import-x/no-useless-path-segments': 'error',
      // Size and nesting
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'n/no-extraneous-import': 'off',

      'n/no-missing-import': 'off',
      'n/no-unpublished-import': 'off',

      // Sorting: imports, named imports and exports, object keys, types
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
      'src/admin/**/*.js',
      'src/controllers/dbController/**',
      'src/controllers/llmController/limiter.js',
      'src/models/**',
    ],
    rules: { 'perfectionist/sort-objects': 'off' },
  },

  // JavaScript: the existing code, converted to TypeScript later
  {
    files: ['**/*.{js,jsx}'],
    linterOptions: {
      // directives left over from the former airbnb config
      reportUnusedDisableDirectives: 'off',
    },
    rules: {
      camelcase: ['error', { properties: 'never' }],
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
    },
  },
  {
    extends: [react.configs.flat.recommended],
    files: ['src/admin/**/*.jsx', 'src/react-email/**/*.jsx'],
    languageOptions: {
      globals: { ...globals.browser },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/exhaustive-deps': 'warn',
      'react-hooks/rules-of-hooks': 'error',
      'react/prop-types': 'off',
    },
    settings: { react: { version: '18.3' } },
  },
  {
    // Bundled by AdminJS: extensionless imports, and the design system is provided by adminjs
    files: ['src/admin/**/*.{js,jsx}'],
    settings: {
      'import-x/core-modules': ['@adminjs/design-system', '@adminjs/design-system/styled-components'],
      'import-x/resolver-next': [
        createNodeResolver({ conditionNames: ['fixtures', 'node', 'import', 'default'], extensions: ['.js', '.jsx'] }),
      ],
    },
  },

  // TypeScript: strictest typed rules
  {
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      importX.flatConfigs.typescript,
    ],
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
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
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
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
