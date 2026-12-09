/**
 * Text of a document field for a cell or a page. Any field may be missing in an old document: it shows a dash.
 */
export const EMPTY = '—';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const shortDayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'short' });
const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

function formatWith(format: Intl.DateTimeFormat, value: null | string | undefined): string {
  if (!value) return EMPTY;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : format.format(date);
}

/** An ISO date in the time zone and locale of the browser; the raw text when it is not a date. */
export function formatDate(value: null | string | undefined): string {
  return formatWith(dateFormat, value);
}

/** The compact form of formatDate, for a table cell: ["12/9/26", "1:56 AM"] in English; undefined for no date. */
export function shortDateParts(value: null | string | undefined): [day: string, time: string] | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : [shortDayFormat.format(date), timeFormat.format(date)];
}

/**
 * The end of an id, for a table cell: "…e51a036b". A MongoDB id starts with its creation time, which documents of
 * the same day share, and ends with a counter, which tells them apart.
 */
export function shortId(id: string): string {
  return id.length > 10 ? `…${id.slice(-8)}` : id;
}

/** The start of a text, cut at the last word that fits in `max` characters, with an ellipsis: "How are…". */
export function shortText(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  // a single word longer than half the room is cut inside
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** The distance of two embeddings, to 5 decimals: the digits past them tell nothing. */
export function formatDistance(value: unknown): string {
  return typeof value === 'number' ? value.toFixed(5) : formatValue(value);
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
