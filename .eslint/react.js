/** The rules the client and the admin share: React code, compiled by React Compiler and bundled by Vite. */
import compat from 'eslint-plugin-compat';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

import reactCompiler from './reactCompiler.ts';

const MEMOIZATION_MESSAGE = 'React Compiler memoizes: write the plain value or function.';
// React Compiler memoizes components and hooks: no manual memoization
export const BANNED_MEMOIZATION = {
  importNames: ['useMemo', 'useCallback', 'memo'],
  message: MEMOIZATION_MESSAGE,
  name: 'react',
};

/** The same, for no-restricted-syntax. */
export const BANNED_REACT_MEMOIZATION = {
  message: MEMOIZATION_MESSAGE,
  selector: 'MemberExpression[object.name="React"][property.name=/^(memo|useMemo|useCallback)$/]',
};

/** The `paths` and `patterns` of no-restricted-imports that keep React out of the folders without UI. */
export const bannedReact = (message) => ({
  paths: [
    { message, name: 'react' },
    { message, name: 'react-dom' },
  ],
  patterns: [{ group: ['react-dom/*'], message }],
});

export const reactApps = [
  {
    extends: [
      react.configs.flat.recommended,
      react.configs.flat['jsx-runtime'],
      jsxA11y.flatConfigs.recommended,
      compat.configs['flat/recommended'],
      reactHooks.configs.flat['recommended-latest'],
    ],
    files: ['{client,admin}/**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-refresh': reactRefresh },
    rules: {
      // A component is a PascalCase file, or a PascalCase folder with an index when it needs several files.
      // A feature is a camelCase folder of components.
      'check-file/filename-naming-convention': [
        'error',
        {
          '**/!(answers|ui)/*.ts': 'CAMEL_CASE',
          '**/!(index).tsx': 'PASCAL_CASE',
          '**/src/{answers,ui}/*.ts': 'PASCAL_CASE',
        },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': [
        'error',
        {
          'src/!(answers|app|features|ui)/**/': 'CAMEL_CASE',
          'src/answers/*/': 'PASCAL_CASE',
          'src/app/*/': 'PASCAL_CASE',
          'src/features/*/': 'CAMEL_CASE',
          'src/ui/*/': 'PASCAL_CASE',
        },
      ],
      // Sorting: imports, named imports and exports, object keys, types, JSX props
      'perfectionist/sort-imports': ['error', { internalPattern: ['^src/', '^@cv-assistant/'] }],
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
    settings: { react: { version: '19.3' } },
  },
  // Configuration files and scripts, run by Node.js
  {
    files: ['{client,admin}/*.config.{js,ts}', 'client/scripts/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
    rules: { 'check-file/filename-naming-convention': 'off', 'compat/compat': 'off' },
  },
  {
    files: ['{client,admin}/**/*.{ts,tsx}'],
    rules: {
      // `const { noDelay, ...body } = message` is how an object loses the keys it does not keep
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // Numbers are interpolated in CSS (styled-components) and in messages on every other line
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'react/display-name': 'off',
      'react/prop-types': 'off', // props are typed
    },
  },
  // Every component and hook must be optimized by React Compiler, as the build compiles them
  {
    files: ['{client,admin}/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*.d.ts'],
    plugins: { 'react-compiler': reactCompiler },
    rules: { 'react-compiler/compiled': 'error' },
  },
  // and it memoizes them: no manual memoization. clientBans.js and admin.js add their own bans to
  // these: a redeclared rule replaces the previous one entirely, so each block repeats the bans it keeps.
  {
    files: ['{client,admin}/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: [BANNED_MEMOIZATION] }],
      'no-restricted-syntax': ['error', BANNED_REACT_MEMOIZATION],
    },
  },
];

// The exceptions to the folders of client.js and admin.js: they come after them
export const reactExceptions = [
  {
    files: ['{client,admin}/src/main.tsx'],
    rules: { 'check-file/filename-naming-convention': 'off', 'check-file/folder-match-with-fex': 'off' },
  },
  // A test has the name of what it tests, and its JSX lives outside the component folders
  {
    files: ['{client,admin}/**/*.test.{ts,tsx}', '{client,admin}/test/**/*.{ts,tsx}'],
    rules: {
      'check-file/filename-naming-convention': 'off',
      'check-file/folder-match-with-fex': [
        'error',
        { '*.{ts,tsx}': '**/{src,test}/**/', '*.test.{ts,tsx}': '**/src/**/' },
      ],
    },
  },
];
