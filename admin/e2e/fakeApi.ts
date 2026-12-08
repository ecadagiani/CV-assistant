/**
 * A scripted stand-in for /api/admin, for the browser tests: it sits behind the proxy of vite preview
 * (ADMIN_API_TARGET in playwright.config.ts) and answers from an in-memory database, in the shapes of the
 * contract shared with the API. Like the real API, it refuses a write whose Origin is not its Host: a proxy that
 * rewrites Host fails the tests.
 */
/* eslint-disable @typescript-eslint/naming-convention -- `_id`, the id key of MongoDB, in every document */
import type { IncomingMessage, ServerResponse } from 'node:http';

import { createServer } from 'node:http';

import type {
  AdminBulkDeleteResponse,
  AdminConversation,
  AdminConversationShow,
  AdminLoginInput,
  AdminNearestResponse,
  AdminStats,
  AdminUser,
  AdminUserShow,
  AdminWriteError,
} from 'contract/admin';

import type { FakeDb } from './fakeData.ts';

import { STATS_SAMPLE } from '../test/statsSample.ts';
import { FAKE_META, fakeId, seedDb } from './fakeData.ts';
import { listPage } from './fakeList.ts';

/** vite preview relays /api to this port (playwright.config.ts). */
export const FAKE_API_PORT = 3201;
export const FAKE_LOGIN: AdminLoginInput = { password: 'sample-password-1234', username: 'admin' };
export const SESSION_COOKIE = { name: 'admin_session', value: 'fake-session-token' };

/** How POST /session answers: by the credentials, 429 with a delay, or 503 (password too short in production). */
export type LoginMode = { retryAfter: number; type: 'blocked' } | { type: 'credentials' } | { type: 'disabled' };

export type FakeApi = {
  close: () => Promise<void>;
  db: FakeDb;
  loginMode: LoginMode;
  /** Every request, oldest first: its method, its path under /api/admin with the query, its JSON body. */
  requests: { body: unknown; method: string; path: string }[];
  stats: AdminStats;
};

type Body = Record<string, unknown>;
type Answer = { body?: unknown; headers?: Record<string, string>; status: number };

const ROOT = '/api/admin';
const error = (status: number, message: string, fields?: Record<string, string>): Answer => ({
  body: { error: message, ...(fields && { fields }) } satisfies AdminWriteError,
  status,
});
const json = (body: unknown, status = 200): Answer => ({ body, status });

function readBody(request: IncomingMessage): Promise<Body | undefined> {
  return new Promise((resolve, reject) => {
    let text = '';
    request.on('data', (chunk: Buffer) => (text += chunk.toString()));
    request.on('end', () => {
      resolve(text ? (JSON.parse(text) as Body) : undefined);
    });
    request.on('error', reject);
  });
}

/** The rule of sameOriginWrites (api/src/routes/adminRoute/middlewares.ts). */
function isCrossOrigin({ headers, method }: IncomingMessage): boolean {
  if (method === 'GET' || headers.origin === undefined) return false;
  return URL.canParse(headers.origin) ? new URL(headers.origin).host !== headers.host : true;
}

function login(api: FakeApi, body: Body | undefined): Answer {
  if (api.loginMode.type === 'disabled') return error(503, 'Login disabled');
  if (api.loginMode.type === 'blocked') {
    return { ...error(429, 'Too many failed logins'), headers: { 'Retry-After': String(api.loginMode.retryAfter) } };
  }
  if (body?.['username'] !== FAKE_LOGIN.username || body['password'] !== FAKE_LOGIN.password) {
    return error(401, 'Wrong username or password');
  }
  const cookie = `${SESSION_COOKIE.name}=${SESSION_COOKIE.value}; Path=${ROOT}; HttpOnly; SameSite=Strict`;
  return { headers: { 'Set-Cookie': cookie }, status: 204 };
}

/** GET /:resource/:id, with the references that the real API populates. */
function show(db: FakeDb, resource: keyof FakeDb, doc: Body): Answer {
  if (resource === 'conversations') {
    const conversation = doc as AdminConversation;
    const ids = conversation.messages ?? [];
    const messages = db.messages.filter(({ _id }) => ids.includes(_id));
    const populated = messages.map(({ _id, questionId, responseId }) => ({ _id, questionId, responseId }));
    return json({ ...conversation, messages: populated } satisfies AdminConversationShow);
  }
  if (resource === 'users') {
    const user = doc as AdminUser;
    const ids = user.conversations ?? [];
    const conversations = db.conversations.filter(({ _id }) => ids.includes(_id));
    return json({ ...user, conversations } satisfies AdminUserShow);
  }
  return json(doc);
}

/** A write that gives the key of another setting or knowledge: the duplicate key answer of the real API. */
function duplicateKey(rows: Body[], body: Body, id?: string): Answer | undefined {
  if (body['key'] === undefined || !rows.some((row) => row['key'] === body['key'] && row['_id'] !== id)) return;
  return error(400, 'Duplicate key', { key: 'Already used' });
}

function resourceRoute(api: FakeApi, method: string, path: string, query: URLSearchParams, body: Body): Answer {
  const [, name = '', id] = path.split('/');
  if (!Object.hasOwn(api.db, name)) return error(404, 'Not found');
  const resource = name as keyof FakeDb;
  const rows = api.db[resource] as Body[];
  /** Removes the rows of these ids in place, and counts them. */
  const remove = (ids: readonly unknown[]) => {
    const kept = rows.filter((row) => !ids.includes(row['_id']));
    const removed = rows.length - kept.length;
    rows.splice(0, rows.length, ...kept);
    return removed;
  };
  if (id === undefined && method === 'GET') return listPage(rows, query, FAKE_META.filters[resource]);
  if (id === undefined && method === 'POST') {
    const refused = duplicateKey(rows, body);
    if (refused) return refused;
    const created = { _id: fakeId(9, rows.length), createdAt: new Date().toISOString(), ...body };
    rows.push(created);
    return json(created, 201);
  }
  if (id === 'bulk-delete' && method === 'POST') {
    return json({ deleted: remove(body['ids'] as unknown[]) } satisfies AdminBulkDeleteResponse);
  }
  const doc = rows.find((row) => row['_id'] === id);
  if (!doc) return error(404, 'Not found');
  if (method === 'GET') return show(api.db, resource, doc);
  if (method === 'DELETE') {
    remove([id]);
    return { status: 204 };
  }
  if (method === 'PATCH') return duplicateKey(rows, body, id) ?? json(Object.assign(doc, body));
  return error(404, 'Not found');
}

function route(api: FakeApi, request: IncomingMessage, url: URL, body: Body | undefined): Answer {
  const method = request.method ?? 'GET';
  const path = url.pathname.slice(ROOT.length);
  if (!url.pathname.startsWith(`${ROOT}/`)) return error(404, 'Not found');
  if (isCrossOrigin(request)) return error(403, 'Cross-origin request refused');
  if (path === '/session' && method === 'POST') return login(api, body);
  if (!request.headers.cookie?.includes(`${SESSION_COOKIE.name}=${SESSION_COOKIE.value}`)) {
    return error(401, 'Not logged in');
  }
  if (path === '/session') return { status: 204 };
  if (path === '/meta') return json(FAKE_META);
  if (path === '/stats') return json(api.stats);
  if (path === '/knowledges/reindex' || path === '/semantic-caches/re-embed') return { status: 202 };
  if (/^\/semantic-caches\/[^/]+\/nearest$/.test(path)) {
    const nearest = api.db['semantic-caches'].map(({ _id, question = '' }, index) => ({ _id, question, score: index }));
    return json({ nearest, totalTokens: 7 } satisfies AdminNearestResponse);
  }
  return resourceRoute(api, method, path, url.searchParams, body ?? {});
}

/** Starts the fake API on FAKE_API_PORT, with a new database and the sample stats. */
export async function startFakeApi(): Promise<FakeApi> {
  const api: FakeApi = {
    close: () => Promise.resolve(),
    db: seedDb(),
    loginMode: { type: 'credentials' },
    requests: [],
    stats: STATS_SAMPLE,
  };
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? '/', 'http://fake-api');
    readBody(request)
      .then((body) => {
        api.requests.push({
          body,
          method: request.method ?? 'GET',
          path: `${url.pathname.slice(ROOT.length)}${url.search}`,
        });
        const answer = route(api, request, url, body);
        const content = answer.body === undefined ? undefined : JSON.stringify(answer.body);
        response.writeHead(answer.status, {
          ...(content !== undefined && { 'Content-Type': 'application/json' }),
          ...answer.headers,
        });
        response.end(content);
      })
      .catch(() => response.writeHead(400).end());
  });
  await new Promise<void>((resolve) => server.listen(FAKE_API_PORT, resolve));
  api.close = () =>
    new Promise((resolve) => {
      server.closeAllConnections();
      server.close(() => {
        resolve();
      });
    });
  return api;
}
