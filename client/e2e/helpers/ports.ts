import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

/** How many files of tests run at once, each in a worker of Playwright with a site and a fake API of its own. */
export const NB_WORKERS = process.env['CI'] ? 2 : 4; // the CI has four processors, for the pages and the tests
/** Between the ports of two workers: the ports next to those of the first one belong to other servers and worktrees. */
const STRIDE = 5000;

// The ports of the first worker: E2E_CLIENT_PORT and E2E_API_PORT of the root .env (set by `npm run dev_ports`) or of
// the environment, so that two worktrees can run them at once
const env = loadEnv('', fileURLToPath(new URL('../../..', import.meta.url)), 'E2E_');

export const portsOf = (worker: number) => ({
  api: Number(env['E2E_API_PORT'] ?? 3101) + worker * STRIDE,
  client: Number(env['E2E_CLIENT_PORT'] ?? 3100) + worker * STRIDE,
});

const { api, client } = portsOf(Number(process.env['TEST_PARALLEL_INDEX'] ?? 0));

/** The port of the production build of the client that the tests of this worker open. */
export const CLIENT_PORT = client;

/** This build has VITE_API_URL pointing to this port (playwright.config.ts). */
export const FAKE_API_PORT = api;
