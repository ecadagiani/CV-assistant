import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';

/** An answer of the fake API. */
export type FakeAnswer = { body?: unknown; headers?: Record<string, string>; status: number };

export function accept(body: unknown, status = 200): FakeAnswer {
  return { body, status };
}

export function refuse(status: number, error: string, fields?: Record<string, string>): FakeAnswer {
  return { body: { error, fields } satisfies AdminWriteError, status };
}
