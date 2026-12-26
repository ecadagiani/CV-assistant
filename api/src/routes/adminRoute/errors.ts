import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';
import type { Response } from 'express';

import _ from 'lodash';
import mongoose from 'mongoose';
import { z } from 'zod';

const DUPLICATE_KEY_CODE = 11_000;

export function sendError(res: Response, status: number, error: string): void {
  res.status(status).json({ error } satisfies AdminWriteError);
}

export function sendNotFound(res: Response): void {
  sendError(res, 404, 'Document not found');
}

/** Answers 400 when the request is to blame. Returns false for any other error, which the caller throws again. */
export function sendRequestError(res: Response, error: unknown): boolean {
  const body = describeRequestError(error);
  if (body) res.status(400).json(body);
  return body !== undefined;
}

function describeRequestError(error: unknown): AdminWriteError | undefined {
  if (error instanceof z.ZodError) return withFields('Invalid request', describeFields(error));
  if (error instanceof mongoose.Error.ValidationError) {
    return withFields('Validation failed', _.mapValues(error.errors, 'message'));
  }
  if (error instanceof mongoose.mongo.MongoServerError && error.code === DUPLICATE_KEY_CODE) {
    // the fields of the unique index, such as { type, value } for a ban
    const keyValue = error['keyValue'] as Record<string, unknown> | undefined;
    return withFields(
      'Duplicate key',
      _.mapValues(keyValue, () => 'Already used'),
    );
  }
  return undefined;
}

function withFields(error: string, fields: Record<string, string>): AdminWriteError {
  return _.isEmpty(fields) ? { error } : { error, fields };
}

/** The message of each refused field, by its path. */
function describeFields(error: z.ZodError): Record<string, string> {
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
