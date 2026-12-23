/** The time of a day, as `language` writes it. */
export const getTimeText = (language: string, date: Date): string =>
  // some browsers write "2:32 PM" with a narrow space, which the font of the page does not draw
  date.toLocaleTimeString(language, { timeStyle: 'short' }).replaceAll('\u202F', '\u00A0');

/**
 * The day of `date` in short, with its year when that is not the one of `today`. Null when it is `today`, a day as
 * `toDateString` writes it.
 */
export function getPastDayText(language: string, date: Date, today: string): null | string {
  if (date.toDateString() === today) return null;
  return date.toLocaleDateString(language, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === new Date(today).getFullYear() ? undefined : 'numeric',
  });
}

/** The day and the time of the start of a conversation. */
export const getStartText = (language: string, date: Date): string =>
  `${date.toLocaleDateString(language, { dateStyle: 'long' })}, ${getTimeText(language, date)}`;
