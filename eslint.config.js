/**
 * The ESLint config of the whole repository. Each file of .eslint/ holds the rules of one kind of code, and targets
 * its folders with `files`: `eslint .` gives the same result in a package, at the root and in an editor.
 */
import prettier from 'eslint-config-prettier/flat';
import { defineConfig } from 'eslint/config';

import { admin } from './.eslint/admin.js';
import { api } from './.eslint/api.js';
import { client } from './.eslint/client.js';
import { clientBans } from './.eslint/clientBans.js';
import { contract, email, node } from './.eslint/node.js';
import { reactApps, reactExceptions } from './.eslint/react.js';
import { shared } from './.eslint/shared.js';

export default defineConfig([
  ...shared,
  ...node,
  ...api,
  ...contract,
  ...email,
  ...reactApps,
  ...client,
  ...clientBans,
  ...admin,
  ...reactExceptions,
  // Formatting is Prettier's job
  prettier,
]);
