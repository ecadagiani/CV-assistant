/**
 * The value of a setting, typed as text in a text area. The API stores it as it is sent (a Mongoose Mixed), and its
 * readers rely on its type: the LLM providers read an emptied value as the number 0.
 */

/** Reads the value typed in the form as JSON, else as a number or a boolean, else leaves it a string. */
export function parseValue(value: string): unknown {
  let parsedValue: unknown = value;
  try {
    parsedValue = JSON.parse(value);
  } catch {
    if (!Number.isNaN(Number(value))) {
      parsedValue = Number(value);
    } else if (value.toLowerCase() === 'true' || value.toLowerCase() === 'false') {
      parsedValue = value.toLowerCase() === 'true';
    }
  }
  return parsedValue;
}

/**
 * The text a stored value is edited as, which `parseValue` reads back to the same value: an object as indented
 * JSON, and a string as it is unless it would read as another type ("42", "true", ""), then quoted as JSON.
 */
export function toValueText(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return parseValue(value) === value ? value : JSON.stringify(value);
  if (typeof value === 'number') return String(value);
  return JSON.stringify(value, null, 2);
}
