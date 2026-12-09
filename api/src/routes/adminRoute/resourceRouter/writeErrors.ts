import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';
import type { Response } from 'express';

import mongoose from 'mongoose';
import { z } from 'zod';

/** Each field a zod error names, with its message; an unknown key is a field of its own. */
function zodFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) fields[[...issue.path, key].join('.')] = 'Unknown field';
    } else if (issue.path.length > 0) {
      fields[issue.path.join('.')] = issue.message;
    }
  }
  return fields;
}

function withFields(error: string, fields: Record<string, string>): AdminWriteError {
  return Object.keys(fields).length > 0 ? { error, fields } : { error };
}

/** The response body of a request error, undefined for an error that is not one. */
function describeRequestError(error: unknown): AdminWriteError | undefined {
  if (error instanceof z.ZodError) return withFields('Invalid request', zodFields(error));
  if (error instanceof mongoose.Error.ValidationError) {
    const fields = Object.entries(error.errors).map(([path, { message }]) => [path, message]);
    return withFields('Validation failed', Object.fromEntries(fields) as Record<string, string>);
  }
  if (error instanceof mongoose.Error.CastError) return withFields('Invalid value', { [error.path]: error.message });
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
    // keyValue: the fields of the unique index, as { type, value } for the bans
    const paths = Object.keys((error['keyValue'] as object | undefined) ?? {});
    return withFields('Duplicate key', Object.fromEntries(paths.map((path) => [path, 'Already used'])));
  }
  return undefined;
}

/**
 * Answers 400 `AdminWriteError` to a zod error, a Mongoose validation or cast error, or a duplicate key.
 * False for any other error, which the caller throws again.
 */
export function sendRequestError(res: Response, error: unknown): boolean {
  const body = describeRequestError(error);
  if (!body) return false;
  res.status(400).json(body);
  return true;
}
