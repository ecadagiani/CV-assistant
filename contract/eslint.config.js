import { defineConfig } from 'eslint/config';
import path from 'node:path';

import api from '../api/eslint.config.js';

const ROOT = path.join(import.meta.dirname, '..');

// The contract follows the rules of the API, where it lived before it became a package.
export default defineConfig([
  ...api,
  {
    files: ['*.ts'],
    rules: {
      // the client and the admin bundle the contract as it is: it imports only its own files
      'no-restricted-imports': [
        'error',
        { patterns: [{ message: 'the contract imports only its own files.', regex: '^(?!\\./[^/]+$)' }] },
      ],
    },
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
