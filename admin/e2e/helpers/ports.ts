import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

// The ports of the browser tests: E2E_ADMIN_PORT and E2E_ADMIN_API_PORT of the root .env (set by `npm run dev_ports`)
// or of the environment, so that two worktrees can run them at once
const env = loadEnv('', fileURLToPath(new URL('../../..', import.meta.url)), 'E2E_ADMIN_');

/** The port of vite preview, which serves the production build of the admin that the browser tests open. */
export const ADMIN_PORT = Number(env['E2E_ADMIN_PORT'] ?? 3102);

/** vite preview relays /api to this port (playwright.config.ts). */
export const FAKE_API_PORT = Number(env['E2E_ADMIN_API_PORT'] ?? 3103);
