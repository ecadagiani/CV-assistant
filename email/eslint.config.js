import { defineConfig } from 'eslint/config';
import path from 'node:path';

import api from '../api/eslint.config.js';

const ROOT = path.join(import.meta.dirname, '..');

// The emails follow the rules of the API, where they lived before they became a package.
export default defineConfig([
  ...api,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      // React and React Email are dev tools here: the API reads dist/, and production installs none of them
      'import-x/no-extraneous-dependencies': ['error', { packageDir: [import.meta.dirname, ROOT] }],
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
    files: ['emails/**'],
    rules: { 'check-file/folder-naming-convention': 'off' },
  },
  // this file borrows the config of the API: the one import that leaves the package, and it imports dev tools
  {
    files: ['eslint.config.js'],
    rules: {
      'import-x/no-extraneous-dependencies': ['error', { packageDir: [import.meta.dirname, ROOT] }],
      'import-x/no-relative-packages': 'off',
    },
  },
]);
