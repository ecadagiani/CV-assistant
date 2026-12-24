import { z } from 'zod';

import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { writeErrorSchema } from './schemas';
import { endSession } from './session';

// relative, for the session cookie to go with every call: Vite relays it to the API in development
const API_ROOT = '/api/admin';
const SESSION_PATH = '/session';

type ErrorDetails = { fields?: Record<string, string> | undefined; retryAfter?: number | undefined };

/** A call that failed. */
export class AdminApiError extends Error {
  /** What is wrong with each refused field, by path. */
  readonly fields: Readonly<Record<string, string>>;
  /** In seconds. */
  readonly retryAfter: number | undefined;
  /** 0 when the API cannot be reached. */
  readonly status: number;

  constructor(status: number, message: string, { fields = {}, retryAfter }: ErrorDetails = {}) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.fields = fields;
    this.retryAfter = retryAfter;
  }
}

/** The JSON of a response, or undefined for an empty body. */
async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  return text === '' ? undefined : JSON.parse(text);
}

function readRetryAfter({ headers }: Response): number | undefined {
  const seconds = Number.parseInt(headers.get('Retry-After') ?? '', 10);
  return Number.isNaN(seconds) ? undefined : seconds;
}

async function readError(response: Response): Promise<AdminApiError> {
  const body = writeErrorSchema.safeParse(await readJson(response).catch(() => undefined)).data;
  return new AdminApiError(response.status, body?.error ?? `The admin API answered ${response.status}`, {
    fields: body?.fields,
    retryAfter: readRetryAfter(response),
  });
}

type CallOptions = { body?: unknown; method?: 'DELETE' | 'GET' | 'PATCH' | 'POST'; signal?: AbortSignal };

/**
 * Calls `/api/admin<path>` and gives its answer, read by `schema`. Rejects with an AdminApiError, and ends the session
 * on a 401.
 */
export async function adminFetch<Data>(
  path: string,
  schema: z.ZodType<Data>,
  { body, method = 'GET', signal }: CallOptions = {},
): Promise<Data> {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...(body !== undefined && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    method,
    signal: signal ?? null,
  }).catch(() => {
    throw new AdminApiError(0, 'The admin API cannot be reached');
  });

  if (!response.ok) {
    // a wrong password and a late sign-out answer 401 too, without a session to end
    const isSessionWrite = path === SESSION_PATH && method !== 'GET';
    if (response.status === 401 && !isSessionWrite) endSession();
    throw await readError(response);
  }

  const json = await readJson(response).catch(() => {
    throw new AdminApiError(response.status, `${path} answered a body that is not JSON`);
  });
  const answer = schema.safeParse(json);
  if (!answer.success) {
    throw new AdminApiError(response.status, `${path} answered an unexpected shape: ${z.prettifyError(answer.error)}`);
  }
  return answer.data;
}

/** The path of a document in the API. */
export const documentPath = (resource: AdminResourceName, id: string): string =>
  `/${resource}/${encodeURIComponent(id)}`;
