/**
 * The zod schemas of the admin requests, the barrier against NoSQL injection: nothing of a request reaches Mongoose
 * without going through one of them.
 */
import type { AdminBulkDeleteInput, AdminLoginInput } from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';
import mongoose from 'mongoose';
import { z } from 'zod';

/** A MongoDB id, as its 24 hexadecimal characters. */
export const objectId = z.string().refine((value) => mongoose.isObjectIdOrHexString(value), 'Invalid id');

export const loginBody = matches<AdminLoginInput>()(z.strictObject({ password: z.string(), username: z.string() }));

export const bulkDeleteBody = matches<AdminBulkDeleteInput>()(
  z.strictObject({ ids: z.array(objectId).min(1).max(100) }),
);

/** Any JSON value, for the fields that Mongoose does not cast. */
export const valueWithoutOperator = z
  .unknown()
  .refine((value) => !hasOperatorKey(value), 'An object key cannot start with $, at any depth');

/** MongoDB reads an object key that starts with `$` as an operator. */
export function hasOperatorKey(value: unknown): boolean {
  // a stack rather than recursion: a deeply nested body cannot overflow the call stack
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const current = pending.pop();
    if (typeof current !== 'object' || current === null) continue;
    for (const [key, child] of Object.entries(current)) {
      if (key.startsWith('$')) return true;
      pending.push(child);
    }
  }
  return false;
}
