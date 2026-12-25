import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';
import type { FormField } from 'src/resources/descriptor';

import { AdminApiError, adminFetch, documentPath } from 'src/services/api';
import { documentSchema } from 'src/services/schemas';
import { errorMessage } from 'src/utils/errorMessage';

/** Creates a document, or changes the one of this id. Gives the id of the saved document. */
export async function saveDocument(
  resource: AdminResourceName,
  body: Record<string, unknown>,
  id?: string,
): Promise<string> {
  if (id === undefined) {
    const created = await adminFetch(`/${resource}`, documentSchema, { body, method: 'POST' });
    return created._id;
  }
  const hasChanges = Object.keys(body).length > 0;
  if (hasChanges) await adminFetch(documentPath(resource, id), documentSchema, { body, method: 'PATCH' });
  return id;
}

/** What a form shows after a failed save. */
export type FormErrors = {
  /** By name of field. */
  fields: Readonly<Record<string, string>>;
  /** What is wrong with the whole form. */
  messages: readonly string[];
};

/** Sorts what the API refused. A path that is not a field, such as `responses.0.response`, becomes a message. */
export function toFormErrors(error: unknown, fields: readonly FormField[]): FormErrors {
  const refusals = Object.entries(error instanceof AdminApiError ? error.fields : {});
  const isField = (path: string) => fields.some(({ name }) => name === path);
  return {
    fields: Object.fromEntries(refusals.filter(([path]) => isField(path))),
    messages: [
      errorMessage(error),
      ...refusals.filter(([path]) => !isField(path)).map(([path, reason]) => `${path}: ${reason}`),
    ],
  };
}
