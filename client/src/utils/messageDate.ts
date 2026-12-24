import { replaceNarrowSpaces } from './narrowSpaces';

export const getTimeText = (language: string, date: Date): string =>
  // some browsers write "2:32 PM" with a narrow space
  replaceNarrowSpaces(date.toLocaleTimeString(language, { timeStyle: 'short' }));

/** The day in short, with its year when it is not this one. Null for `today`, a day as `toDateString` writes it. */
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
