/** What a missing value shows. */
export const EMPTY = '—';

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const SHORT_DAY = new Intl.DateTimeFormat(undefined, { dateStyle: 'short' });
const TIME = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

type DateText = null | string | undefined;

function parseDate(value: DateText): Date | undefined {
  const date = new Date(value ?? '');
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** A date in the language and the time zone of the browser. A text that is not a date stays as it is. */
export function formatDate(value: DateText): string {
  const date = parseDate(value);
  return date ? DATE.format(date) : formatValue(value);
}

/** The day and the time of a date, as short as the language of the browser allows: `['12/9/26', '1:56 AM']`. */
export function shortDateParts(value: DateText): [day: string, time: string] | undefined {
  const date = parseDate(value);
  return date && [SHORT_DAY.format(date), TIME.format(date)];
}

/** The end of an id, as `…e51a036b`: the start of a MongoDB id is its date, the same for all the ids of a day. */
export function shortId(id: string): string {
  return id.length > 10 ? `…${id.slice(-8)}` : id;
}

/** The start of a text, on one line. It is cut between two words, unless the last space is in its first half. */
export function shortText(text: string, maxLength: number): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= maxLength) return line;
  const cut = line.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** The distance of two embeddings: the digits past the fifth decimal tell nothing. */
export function formatDistance(value: unknown): string {
  return typeof value === 'number' ? value.toFixed(5) : formatValue(value);
}

/** Any value as text: Yes or No for a boolean, compact JSON for an object. */
export function formatValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return EMPTY;
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return JSON.stringify(value);
}
