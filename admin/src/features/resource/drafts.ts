/** The text typed in each field of a form: from a document, then back to the body that the API receives. */
import type { FormField } from 'src/resources/descriptor';

import { fromDraft, toDraft } from 'src/utils/formValues';

/** By name of field. */
export type Drafts = Readonly<Record<string, string>>;

export function newDrafts(fields: readonly FormField[]): Drafts {
  return Object.fromEntries(fields.map(({ defaultValue = '', name }) => [name, defaultValue]));
}

export function storedDrafts(fields: readonly FormField[], doc: Readonly<Record<string, unknown>>): Drafts {
  return Object.fromEntries(fields.map(({ input, name }) => [name, toDraft(input, doc[name])]));
}

/** The body to send, or what is wrong with each field that cannot be sent. */
type ParsedDrafts = { body: Record<string, unknown> } | { errors: Record<string, string> };

/**
 * Reads the drafts of a new document, or only the ones that differ from the stored document: a text that did not change
 * is not embedded again, and an old document that lacks a required field can still be edited.
 */
export function parseDrafts(fields: readonly FormField[], drafts: Drafts, stored?: Drafts): ParsedDrafts {
  const body: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  fields.forEach(({ input, name, required }) => {
    const draft = drafts[name] ?? '';
    if (draft === stored?.[name]) return;
    if (required && draft.trim() === '') {
      errors[name] = 'Required';
      return;
    }
    const parsed = fromDraft(input, draft);
    if ('value' in parsed) body[name] = parsed.value;
    else if ('error' in parsed) errors[name] = parsed.error;
    // left out, a field that was emptied would keep its stored value without a word
    else if (stored) errors[name] = input === 'json' ? 'Cannot be empty: type [] for an empty list' : 'Required';
  });
  return Object.keys(errors).length > 0 ? { errors } : { body };
}
