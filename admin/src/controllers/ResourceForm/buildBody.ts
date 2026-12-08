import type { FormField } from 'src/resources';

import { fromDraft } from 'src/utils/formValues';

/**
 * The write body of a form and the errors of the drafts that do not convert. With `initial`, an edit: only the
 * fields whose draft changed are sent, so that an unchanged text never triggers a new embedding.
 */
export function buildBody(
  form: readonly FormField[],
  drafts: Record<string, string>,
  initial?: Record<string, string>,
): { body: Record<string, unknown>; errors: Record<string, string> } {
  const body: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  form.forEach((field) => {
    const draft = drafts[field.name] ?? '';
    if (initial && draft === (initial[field.name] ?? '')) return;
    const parsed = fromDraft(field.input, draft);
    if ('error' in parsed) errors[field.name] = parsed.error;
    else if ('value' in parsed) body[field.name] = parsed.value;
  });
  return { body, errors };
}
