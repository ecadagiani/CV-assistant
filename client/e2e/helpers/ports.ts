/** The ports of the site and of the fake API, which each worker of Playwright has for itself. */
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

/** How many specs run at once. */
export const WORKER_COUNT = process.env['CI'] ? 2 : 4; // the pages and the tests share the four processors of the CI

/** Between the ports of two workers. Not 1: the next ports belong to other servers and worktrees. */
const STRIDE = 5000;

// The ports of the first worker come from the environment, or from the root .env, where `npm run dev_ports` gives each
// worktree its own.
const env = loadEnv('', fileURLToPath(new URL('../../..', import.meta.url)), 'E2E_');

export const portsOf = (worker: number) => ({
  api: Number(env['E2E_API_PORT'] ?? 3101) + worker * STRIDE,
  client: Number(env['E2E_CLIENT_PORT'] ?? 3100) + worker * STRIDE,
});

/** The site of this worker, and the fake API whose address is written in its build (playwright.config.ts). */
export const { api: FAKE_API_PORT, client: CLIENT_PORT } = portsOf(Number(process.env['TEST_PARALLEL_INDEX'] ?? 0));
