/**
 * The values of a form, kept as text while edited and converted on submit, by the kind of input of each field.
 */
import { parseValue, toValueText } from './parseValue.ts';

/** `mixed`: a value of any type, typed as text and read by `parseValue` (the value of a setting). */
export type FormInput = 'boolean' | 'json' | 'mixed' | 'number' | 'select' | 'text' | 'textarea';

/** The converted value, `skip` to leave the field out of the body, or the error shown under the field. */
export type ParsedDraft = { error: string } | { skip: true } | { value: unknown };

/** The text an input starts from, for a stored value that may be missing or of another type. */
export function toDraft(input: FormInput, value: unknown): string {
  // a stored null is a value of a mixed field, and its absence elsewhere
  if (input === 'mixed') return toValueText(value);
  if (value === undefined || value === null) return '';
  switch (input) {
    case 'boolean':
      return typeof value === 'boolean' ? String(value) : '';
    case 'json':
      return JSON.stringify(value, null, 2);
    case 'number':
    case 'select':
    case 'text':
    case 'textarea':
      if (typeof value === 'string') return value;
      return typeof value === 'number' || typeof value === 'boolean' ? String(value) : JSON.stringify(value);
  }
}

/** The value sent for a draft. An empty number, select or JSON is left out; an empty text is sent as it is. */
export function fromDraft(input: FormInput, draft: string): ParsedDraft {
  switch (input) {
    case 'boolean':
      return { value: draft === 'true' };
    case 'json':
      if (draft.trim() === '') return { skip: true };
      try {
        return { value: JSON.parse(draft) as unknown };
      } catch {
        return { error: 'Invalid JSON' };
      }
    case 'mixed':
      return { value: parseValue(draft) };
    case 'number': {
      if (draft.trim() === '') return { skip: true };
      const number = Number(draft);
      return Number.isFinite(number) ? { value: number } : { error: 'Not a number' };
    }
    case 'select':
      return draft === '' ? { skip: true } : { value: draft };
    case 'text':
    case 'textarea':
      return { value: draft };
  }
}
