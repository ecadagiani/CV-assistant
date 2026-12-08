import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

// The ports of the browser tests: E2E_CLIENT_PORT and E2E_API_PORT of the root .env (set by `npm run dev_ports`) or of
// the environment, so that two worktrees can run them at once
const env = loadEnv('', fileURLToPath(new URL('../..', import.meta.url)), 'E2E_');

/** The port of the production build of the client that the browser tests open. */
export const CLIENT_PORT = Number(env['E2E_CLIENT_PORT'] ?? 3100);

/** The browser tests run the client with VITE_API_URL pointing to this port (playwright.config.ts). */
export const FAKE_API_PORT = Number(env['E2E_API_PORT'] ?? 3101);
