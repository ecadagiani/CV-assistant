/** The value of a form field, edited as a text and converted when the form is sent. */
import { parseValue, toValueText } from './parseValue';

/** `mixed`: a value of any type, such as the value of a setting. */
export type FormInput = 'boolean' | 'json' | 'mixed' | 'number' | 'select' | 'text' | 'textarea';

/** The value to send, what is wrong with the draft, or nothing to send. */
export type ParsedDraft = { error: string } | { skip: true } | { value: unknown };

/** The text that a stored value starts from. It can be missing, or of another type in an old document. */
export function toDraft(input: FormInput, value: unknown): string {
  if (input === 'mixed') return toValueText(value);
  if (value === undefined || value === null) return '';
  if (input === 'boolean') return typeof value === 'boolean' ? String(value) : '';
  if (input === 'json') return JSON.stringify(value, null, 2);
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** The value of a draft. Only a text can be empty: any other empty draft is left out. */
export function fromDraft(input: FormInput, draft: string): ParsedDraft {
  switch (input) {
    case 'boolean':
      return { value: draft === 'true' };
    case 'json':
      return draft.trim() === '' ? { skip: true } : parseJson(draft);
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

function parseJson(draft: string): ParsedDraft {
  try {
    return { value: JSON.parse(draft) as unknown };
  } catch {
    return { error: 'Invalid JSON' };
  }
}
