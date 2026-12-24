import type { FormField } from 'src/resources';

import { fromDraft } from 'src/utils/formValues';

export const REQUIRED_ERROR = 'Required';
/** "Required" would not say how to clear the list of a JSON field. */
const EMPTY_JSON_ERROR = 'Cannot be empty: type [] for an empty list';

/**
 * The write body of a form and the errors of the drafts that do not convert or that leave a required field empty.
 * With `initial`, an edit: only the fields whose draft changed are sent, so that an unchanged text never triggers a
 * new embedding, and an old document that lacks a required field can still be edited on its other fields. A changed
 * draft that cannot be sent (an emptied number, select or JSON) is refused: leaving it out would save nothing.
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
    if (field.required && draft.trim() === '') {
      errors[field.name] = REQUIRED_ERROR;
      return;
    }
    const parsed = fromDraft(field.input, draft);
    if ('error' in parsed) errors[field.name] = parsed.error;
    else if ('value' in parsed) body[field.name] = parsed.value;
    else if (initial) errors[field.name] = field.input === 'json' ? EMPTY_JSON_ERROR : REQUIRED_ERROR;
  });
  return { body, errors };
}
