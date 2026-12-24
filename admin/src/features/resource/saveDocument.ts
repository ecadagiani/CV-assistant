import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { AdminApiError, adminFetch } from 'src/services/api';
import { documentSchema } from 'src/services/schemas';

export type SaveOutcome =
  { fieldErrors: Record<string, string>; messages: string[]; saved: false } | { id: string; saved: true };

/**
 * POSTs a new document, or PATCHes the document `id`. On a failure, the errors of the API are split: those of a
 * field of the form go under it, the others (the message, a path such as `responses.0.response`) above the form.
 */
export async function saveDocument(
  resource: AdminResourceName,
  id: string | undefined,
  body: Record<string, unknown>,
  fieldNames: readonly string[],
): Promise<SaveOutcome> {
  try {
    const path = id === undefined ? `/${resource}` : `/${resource}/${encodeURIComponent(id)}`;
    const saved = await adminFetch(path, documentSchema, { body, method: id === undefined ? 'POST' : 'PATCH' });
    return { id: saved._id, saved: true };
  } catch (error) {
    const fields = Object.entries(error instanceof AdminApiError ? (error.body?.fields ?? {}) : {});
    const isShown = ([path]: [string, string]) => fieldNames.includes(path);
    return {
      fieldErrors: Object.fromEntries(fields.filter(isShown)),
      messages: [
        error instanceof Error ? error.message : String(error),
        ...fields.filter((entry) => !isShown(entry)).map(([path, text]) => `${path}: ${text}`),
      ],
      saved: false,
    };
  }
}
