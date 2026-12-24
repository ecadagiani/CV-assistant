// Sets the ports of this checkout in its root .env, so that several worktrees can run the dev stack and the browser
// tests at the same time. It replaces the lines of the keys below (or adds them) and prints only the ports.
//
//   npm run dev_ports -- <base>   front <base>, API <base>+1, Redis dashboard <base>+2, client browser tests <base>+3
//                                 and +4, and 5000, 10000 and 15000 above these two, admin <base>+5, admin browser
//                                 tests <base>+6 and +7
//   npm run dev_ports             back to the defaults: 3000, 3001, 8001, 3100, 3101, 3002, 3102 and 3103
//
// Restart the stack afterwards (npm run dev_api_restart) for the API and Redis to use the new ports.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [arg] = process.argv.slice(2);
const base = arg === undefined ? undefined : Number(arg);
if (base !== undefined && !(Number.isInteger(base) && base >= 1024 && base <= 34000)) {
  console.error('usage: npm run dev_ports -- <base port between 1024 and 34000>');
  process.exit(1);
}

const front = base ?? 3000;
const api = base === undefined ? 3001 : base + 1;
const values = {
  ADMIN_PORT: base === undefined ? 3002 : base + 5,
  API_URL: `http://localhost:${api}`,
  E2E_ADMIN_API_PORT: base === undefined ? 3103 : base + 7,
  E2E_ADMIN_PORT: base === undefined ? 3102 : base + 6,
  E2E_API_PORT: base === undefined ? 3101 : base + 4,
  E2E_CLIENT_PORT: base === undefined ? 3100 : base + 3,
  FRONT_URL: `http://localhost:${front}`,
  NODE_PORT: api,
  REDIS_INSIGHT_PORT: base === undefined ? 8001 : base + 2,
  VITE_API_URL: `http://localhost:${api}`,
};

const envFile = new URL('../.env', import.meta.url);
if (!existsSync(envFile)) {
  console.error('dev_ports: no .env at the root of this checkout (cp .env.dist .env)');
  process.exit(1);
}
let text = readFileSync(envFile, 'utf8');
for (const [key, value] of Object.entries(values)) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  text = pattern.test(text) ? text.replace(pattern, line) : `${text.replace(/\n?$/, '\n')}${line}\n`;
}
writeFileSync(envFile, text);

console.log(`Front     http://localhost:${front}`);
console.log(`API       http://localhost:${api}`);
console.log(`Admin     http://localhost:${values.ADMIN_PORT}/admin/`);
console.log(`Redis     http://localhost:${values.REDIS_INSIGHT_PORT}`);
console.log(`Browser tests: client ${values.E2E_CLIENT_PORT}, fake API ${values.E2E_API_PORT}`);
console.log(`Browser tests of the admin: admin ${values.E2E_ADMIN_PORT}, fake API ${values.E2E_ADMIN_API_PORT}`);
