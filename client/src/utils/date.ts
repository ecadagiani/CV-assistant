import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

/** The day and the time of `date`, with its year when that is not the year of `now`. */
export function getDateTimeText(language: string, date: Date, now = new Date()): string {
  return date.toLocaleString(language, {
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    month: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

/** A month of the calendar as one number, counted from the year 0: months compare and subtract. */
export type Month = number;

const MONTHS_PER_YEAR = 12;

export const yearOf = (month: Month): number => Math.floor(month / MONTHS_PER_YEAR);

/**
 * The month of a date of the API, which sends a month as its first day at midnight UTC: on a clock west of UTC, that is
 * still the month before.
 */
function toMonth(date: string): Month {
  const utcDate = new Date(date);
  return utcDate.getUTCFullYear() * MONTHS_PER_YEAR + utcDate.getUTCMonth();
}

export type EventPeriod = {
  first: Month;
  /** The event goes on today: its last month is the current one. */
  isOngoing: boolean;
  /** Included in the event, like the first one. */
  last: Month;
};

/**
 * The months of an event. An event with both `ongoing` and `end` is over, and one without either lasts one month, like
 * an ongoing event that has not started yet. `now` is on the clock of the visitor.
 */
export function getEventPeriod(event: Pick<TimelineEvent, 'end' | 'ongoing' | 'start'>, now: Date): EventPeriod {
  const first = toMonth(event.start);
  if (event.end) return { first, isOngoing: false, last: Math.max(first, toMonth(event.end)) };

  const currentMonth = now.getFullYear() * MONTHS_PER_YEAR + now.getMonth();
  const isOngoing = !!event.ongoing && first <= currentMonth;
  return { first, isOngoing, last: isOngoing ? currentMonth : first };
}

function formatMonth(language: string, month: Month, options: Intl.DateTimeFormatOptions): string {
  return new Date(yearOf(month), month % MONTHS_PER_YEAR).toLocaleDateString(language, options);
}

const getMonthText = (language: string, month: Month) =>
  formatMonth(language, month, { month: 'long', year: 'numeric' });

/** Two months and what is between them: "Feb – Jul 2012", or "Oct 2010 – Apr 2013". The same month twice is said once. */
export function getMonthRangeText(language: string, first: Month, last: Month): string {
  if (first === last) return getMonthText(language, first);
  const isOneYear = yearOf(first) === yearOf(last);
  const start = formatMonth(language, first, { month: 'short', year: isOneYear ? undefined : 'numeric' });
  return `${start} – ${formatMonth(language, last, { month: 'short', year: 'numeric' })}`;
}

type DurationTranslate = (key: 'eventDuration', options: { context: string; months: number; years: number }) => string;
type SinceTranslate = (key: 'eventSince', options: { date: string }) => string;

/**
 * A number of months in words, such as "2 years and 1 month", which stay on one line: a narrow card would leave a number
 * at the end of a line and its unit on the next one. `t` is the part of the i18next `t` that it needs.
 */
export function getDurationText(t: DurationTranslate, nbMonths: number): string {
  const context = (unit: string, count: number) => (count === 0 ? '' : `${unit}${count === 1 ? 'One' : 'Plural'}`);
  const months = nbMonths % MONTHS_PER_YEAR;
  const years = Math.floor(nbMonths / MONTHS_PER_YEAR);
  const text = t('eventDuration', { context: context('Year', years) + context('Month', months), months, years });
  return text.replaceAll(' ', '\u00A0');
}

/** When an event took place: its only month, the start of one that goes on, or its first and last months and how long it lasted. */
export function getEventPeriodText(
  t: DurationTranslate & SinceTranslate,
  language: string,
  { first, isOngoing, last }: EventPeriod,
): string {
  if (isOngoing) return t('eventSince', { date: getMonthText(language, first) });
  if (first === last) return getMonthText(language, first);
  return `${getMonthRangeText(language, first, last)}\u00A0· ${getDurationText(t, last - first + 1)}`;
}
