import type { AdminBulkDeleteInput, AdminLoginInput } from '@cv-assistant/contract/admin.ts';

/**
 * The zod schemas of the admin requests: the barrier against NoSQL injection and against writing a field
 * that no resource declares. Nothing of a request reaches Mongoose without going through one of them.
 */
import mongoose from 'mongoose';
import { z } from 'zod';

import { matches } from './matches.ts';

export { declaredFilters, listQuerySchema } from './listQuery.ts';
export { matches } from './matches.ts';

/** A MongoDB id, as the 24 hexadecimal characters of its string form. */
export const objectId = z.string().refine((value) => mongoose.isObjectIdOrHexString(value), 'Invalid id');

export const loginBody = matches<AdminLoginInput>()(z.strictObject({ password: z.string(), username: z.string() }));

export const bulkDeleteBody = matches<AdminBulkDeleteInput>()(
  z.strictObject({ ids: z.array(objectId).min(1).max(100) }),
);

/** True when an object key, at any depth of the value, starts with `$`: MongoDB would read it as an operator. */
export function hasOperatorKey(value: unknown): boolean {
  // a stack rather than recursion: a deeply nested body cannot overflow the call stack
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const current = pending.pop();
    if (Array.isArray(current)) {
      for (const item of current as unknown[]) pending.push(item);
    } else if (typeof current === 'object' && current !== null) {
      for (const [key, child] of Object.entries(current)) {
        if (key.startsWith('$')) return true;
        pending.push(child);
      }
    }
  }
  return false;
}

/** Any JSON value, for a `Mixed` path of a schema, except an object with a key starting with `$`. */
export const mixedValue = z
  .unknown()
  .refine((value) => !hasOperatorKey(value), 'An object key cannot start with $, at any depth');
