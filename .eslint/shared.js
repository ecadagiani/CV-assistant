/** The rules every package follows. Each other file of this folder adds the rules of one kind of code. */
import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import checkFile from 'eslint-plugin-check-file';
import { importX } from 'eslint-plugin-import-x';
import perfectionist from 'eslint-plugin-perfectionist';
import security from 'eslint-plugin-security';
import { globalIgnores } from 'eslint/config';
import path from 'node:path';
import tseslint from 'typescript-eslint';

export const ROOT = path.join(import.meta.dirname, '..');

/**
 * Globs of a package as absolute paths. import-x reads the globs of `devDependencies` from the folder ESLint runs
 * in: absolute, they hold in a package, at the root and in an editor.
 */
export const inFolder = (folder, ...globs) => globs.map((glob) => path.join(ROOT, folder, glob));

export const shared = [
  globalIgnores([
    '**/node_modules/',
    '**/dist/',
    '**/playwright-report/',
    '**/test-results/',
    'api/resources/', // private submodule, linted in its own repository
    'api/client-build/',
    'api/admin-build/',
    'docs/', // private submodule
    '.claude/',
    '.cursor/',
    '.github/',
    '.docker/', // scripts run by the mongo shell
  ]),

  // All files
  {
    extends: [
      js.configs.recommended,
      importX.flatConfigs.recommended,
      perfectionist.configs['recommended-alphabetical'],
      security.configs.recommended,
    ],
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    plugins: { 'check-file': checkFile },
    rules: {
      'import-x/no-cycle': ['error', { includeTypes: true }],
      'import-x/no-named-as-default': 'off', // modules export the same value as default and named
      'import-x/no-named-as-default-member': 'off', // i18next.t on the default instance is the documented use
      // another package of the repository is imported by its name, never by a path that leaves this one
      'import-x/no-relative-packages': 'error',
      'import-x/no-self-import': 'error',
      'import-x/no-useless-path-segments': 'error',
      'max-depth': ['error', 4],
      // a file stays short, tests and configs included: split it before it goes over
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'perfectionist/sort-classes': 'off',
      'perfectionist/sort-modules': 'off',
      // Too many false positives: flags every obj[key]
      'security/detect-object-injection': 'off',
    },
  },

  // TypeScript only: a JavaScript file is refused. The ESLint config is the exception: ESLint needs an extra loader
  // (jiti) to read a TypeScript config, and its plugins ship incomplete types.
  {
    files: ['**/*.{js,jsx,mjs,cjs}'],
    // client/public is served as it is, without a build: its script is written in the JavaScript that browsers read
    ignores: ['eslint.config.js', '.eslint/*.js', 'client/public/theme.js'],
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
      parserOptions: { projectService: true, tsconfigRootDir: ROOT },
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
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'import-x/consistent-type-specifier-style': ['error', 'prefer-top-level'],
    },
  },

  // Tests
  {
    extends: [vitest.configs.recommended],
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'vitest/consistent-test-it': ['error', { fn: 'it' }],
      'vitest/no-conditional-tests': 'error',
      'vitest/prefer-strict-equal': 'error',
    },
  },
];
