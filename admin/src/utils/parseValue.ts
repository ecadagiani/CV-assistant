/**
 * A value of any type, typed as a text: the value of a setting. The type counts, because the API stores the value as it
 * receives it.
 */

/** Reads a text as JSON, else as a number, else as a boolean, else as itself. An empty text is 0. */
export function parseValue(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const number = Number(text);
    if (Number.isFinite(number)) return number; // JSON has no Infinity: it would be stored as null
    const lowerCase = text.toLowerCase();
    if (lowerCase === 'true') return true;
    if (lowerCase === 'false') return false;
    return text;
  }
}

/** The text that `parseValue` reads back as the same value: `42` for a number, `"42"` in quotes for a string. */
export function toValueText(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return parseValue(value) === value ? value : JSON.stringify(value);
  return JSON.stringify(value, null, 2);
}
