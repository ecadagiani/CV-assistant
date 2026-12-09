/**
 * The calls to the admin API. The path is relative to the page, so same origin in production and behind the Vite
 * proxy in dev: the httpOnly session cookie goes with every request without any option.
 */
import { z } from 'zod';

import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';

import { writeErrorSchema } from './schemas.ts';
import { endSession } from './session.ts';

const API_ROOT = '/api/admin';
// a write to it (the login POST, the logout DELETE) answers 401 for wrong credentials or a session already gone:
// unlike any other request, the GET probe included, that 401 does not end the session
const SESSION_PATH = '/session';

/** A failed call: `status` 0 when the API cannot be reached, the HTTP status otherwise. */
export class AdminApiError extends Error {
  readonly body: AdminWriteError | undefined;
  /** Seconds to wait, from the `Retry-After` header of a 429. */
  readonly retryAfter: number | undefined;
  readonly status: number;

  constructor(status: number, body?: AdminWriteError, retryAfter?: number) {
    super(body?.error ?? `The admin API answered ${String(status)}`);
    this.name = 'AdminApiError';
    this.status = status;
    this.body = body;
    this.retryAfter = retryAfter;
  }
}

type AdminFetchInit = { body?: unknown; method?: 'DELETE' | 'PATCH' | 'POST'; signal?: AbortSignal };

/** The JSON of a response, undefined for an empty body (202, 204). Throws on a body that is not JSON. */
async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  return text === '' ? undefined : (JSON.parse(text) as unknown);
}

async function readErrorBody(response: Response): Promise<AdminWriteError | undefined> {
  try {
    const parsed = writeErrorSchema.safeParse(await readJson(response));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

function readRetryAfter(response: Response): number | undefined {
  const seconds = Number(response.headers.get('Retry-After') ?? Number.NaN);
  return Number.isFinite(seconds) ? seconds : undefined;
}

/**
 * Calls `/api/admin<path>` and returns its answer parsed by `schema`. Rejects with an AdminApiError on an error
 * status, an unreachable API or an answer outside its schema; an aborted call rejects with the AbortError.
 * A 401 on any request but a write to the session signs the app out, which shows the login screen.
 */
export async function adminFetch<Response>(
  path: string,
  schema: z.ZodType<Response>,
  init: AdminFetchInit = {},
): Promise<Response> {
  const { body, method, signal } = init;
  let response: globalThis.Response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      ...(body !== undefined && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
      ...(method && { method }),
      ...(signal && { signal }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AdminApiError(0, { error: 'The admin API cannot be reached' });
  }

  if (!response.ok) {
    // AdminFetchInit has no 'GET': a method is set only on a write
    const isSessionWrite = path === SESSION_PATH && method !== undefined;
    if (response.status === 401 && !isSessionWrite) endSession();
    throw new AdminApiError(response.status, await readErrorBody(response), readRetryAfter(response));
  }

  let json: unknown;
  try {
    json = await readJson(response);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AdminApiError(response.status, { error: `${path} answered a body that is not JSON` });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new AdminApiError(response.status, {
      error: `${path} answered an unexpected shape: ${z.prettifyError(parsed.error)}`,
    });
  }
  return parsed.data;
}
