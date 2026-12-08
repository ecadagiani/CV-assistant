/**
 * Text of a document field for a cell or a page. Any field may be missing in an old document: it shows a dash.
 */
export const EMPTY = '—';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** An ISO date in the time zone and locale of the browser; the raw text when it is not a date. */
export function formatDate(value: null | string | undefined): string {
  if (!value) return EMPTY;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

/** A scalar as text, an object or an array as compact JSON. */
export function formatValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return EMPTY;
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number' || typeof value === 'bigint') return value.toString();
  return JSON.stringify(value);
}

/** The value at a dotted path of a document, `ip.country`; undefined when a step is missing. */
export function readPath(doc: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => {
    if (typeof value !== 'object' || value === null) return undefined;
    return (value as Record<string, unknown>)[key];
  }, doc);
}
