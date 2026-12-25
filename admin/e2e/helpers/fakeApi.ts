/**
 * A stand-in for /api/admin, behind the proxy of vite preview (see playwright.config.ts). It answers from an in-memory
 * database, in the shapes of the contract.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';

import { once } from 'node:events';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

import type { AdminCollectionName, AdminLoginInput, AdminStats } from '@cv-assistant/contract/admin.ts';

import type { FakeAnswer } from './fakeAnswer.ts';
import type { FakeDb } from './fakeData.ts';

import { STATS_EMPTY } from '../../test/statsSample.ts';
import { accept, refuse } from './fakeAnswer.ts';
import { answerCollectionRequest } from './fakeCollections.ts';
import { emptyDb, FAKE_META } from './fakeData.ts';
import { FAKE_API_PORT } from './ports.ts';

/** `blocked` is the 429 of too many failures, `disabled` the 503 of a password too short for production. */
type LoginMode = { retryAfter: number; type: 'blocked' } | { type: 'credentials' } | { type: 'disabled' };

/** What a test sets before a request, and reads after it. */
export type FakeApi = {
  db: FakeDb;
  loginMode: LoginMode;
  /** Every request, the oldest first. A path has its query, without `/api/admin`. */
  requests: { body: unknown; method: string; path: string }[];
  stats: AdminStats;
};

type Body = Record<string, unknown>;

const ROOT = '/api/admin';
export const FAKE_LOGIN: AdminLoginInput = { password: 'sample-password-1234', username: 'admin' };
export const SESSION_COOKIE = { name: 'admin_session', value: 'fake-session-token' };

export async function startFakeApi(): Promise<{ api: FakeApi; close: () => Promise<unknown> }> {
  const api: FakeApi = { db: emptyDb(), loginMode: { type: 'credentials' }, requests: [], stats: STATS_EMPTY };
  const server = createServer((request, response) => {
    void answerRequest(api, request, response);
  }).listen(FAKE_API_PORT);
  await once(server, 'listening');

  function close() {
    server.close();
    server.closeAllConnections();
    return once(server, 'close');
  }
  return { api, close };
}

async function answerRequest(api: FakeApi, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? '/', 'http://fake-api');
  const content = await text(request);
  const body = content === '' ? undefined : (JSON.parse(content) as Body);
  const path = url.pathname.slice(ROOT.length);
  api.requests.push({ body, method: request.method ?? 'GET', path: `${path}${url.search}` });

  const answer = route(api, request, { body, path, query: url.searchParams });
  response.writeHead(answer.status, { 'Content-Type': 'application/json', ...answer.headers });
  response.end(answer.body === undefined ? undefined : JSON.stringify(answer.body));
}

function route(
  api: FakeApi,
  request: IncomingMessage,
  { body, path, query }: { body: Body | undefined; path: string; query: URLSearchParams },
): FakeAnswer {
  const { headers, method = 'GET' } = request;
  if (isCrossOriginWrite(request)) return refuse(403, 'Cross-origin request refused');
  if (path === '/session' && method === 'POST') return login(api.loginMode, body);
  if (!headers.cookie?.includes(`${SESSION_COOKIE.name}=${SESSION_COOKIE.value}`)) return refuse(401, 'Not logged in');

  if (path === '/session') return { status: 204 };
  if (path === '/meta') return accept(FAKE_META);
  if (path === '/stats') return accept(api.stats);
  const [, collection = '', id] = path.split('/');
  if (!Object.hasOwn(api.db, collection)) return refuse(404, 'Not found');
  return answerCollectionRequest(api.db, collection as AdminCollectionName, { body: body ?? {}, id, method, query });
}

/** As in the real API: a proxy that rewrites Host fails the tests. */
function isCrossOriginWrite({ headers, method }: IncomingMessage): boolean {
  return method !== 'GET' && headers.origin !== undefined && new URL(headers.origin).host !== headers.host;
}

function login(mode: LoginMode, body: Body | undefined): FakeAnswer {
  if (mode.type === 'disabled')
    return refuse(503, 'Login disabled: ADMIN_PASSWORD must have at least 16 characters in production');
  if (mode.type === 'blocked') {
    return { ...refuse(429, 'Too many failed logins'), headers: { 'Retry-After': String(mode.retryAfter) } };
  }
  if (body?.['username'] !== FAKE_LOGIN.username || body['password'] !== FAKE_LOGIN.password) {
    return refuse(401, 'Wrong username or password');
  }
  const cookie = `${SESSION_COOKIE.name}=${SESSION_COOKIE.value}; Path=${ROOT}; HttpOnly; SameSite=Strict`;
  return { headers: { 'Set-Cookie': cookie }, status: 204 };
}
