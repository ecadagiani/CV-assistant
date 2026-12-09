import type { AdminFilterType } from '@cv-assistant/contract/admin.ts';

import _ from 'lodash';

import type { AdminDocument } from './types.ts';

/** The timestamps of Mongoose, filtered by a range of days. */
export const DATE_FILTERS = { createdAt: 'date', updatedAt: 'date' } as const satisfies Record<string, AdminFilterType>;

/** An enumeration filter on the values of a constants object, such as RESPONSE_ID. */
export function enumOf(constants: Record<string, string>): AdminFilterType {
  return { enum: _.uniq(Object.values(constants)) };
}

/** A string field of a document, after its body schema made it one. */
export function readString(doc: AdminDocument, path: string): string {
  const value: unknown = doc.get(path);
  if (typeof value !== 'string') throw new TypeError(`${path} is not a string`);
  return value;
}
