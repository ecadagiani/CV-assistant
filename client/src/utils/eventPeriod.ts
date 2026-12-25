/** The months of an event of the career, and how the page writes them. */
import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { joinFacts } from './joinFacts';

/** A month as one number, counted from the year 0: months compare and subtract. */
export type Month = number;

const MONTHS_PER_YEAR = 12;

export const yearOf = (month: Month): number => Math.floor(month / MONTHS_PER_YEAR);

/** The API gives a month as its first day at midnight UTC: in America, the local date is still in the month before. */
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

/** An event without `end` lasts one month, unless it is `ongoing` and has started. `now` is on the visitor's clock. */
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

/** Two months, with their year once when it is the same: "Feb – Jul 2012". One month alone is in full: "April 2012". */
export function getMonthRangeText(language: string, first: Month, last: Month): string {
  if (first === last) return getMonthText(language, first);
  const isOneYear = yearOf(first) === yearOf(last);
  const start = formatMonth(language, first, { month: 'short', year: isOneYear ? undefined : 'numeric' });
  return `${start} – ${formatMonth(language, last, { month: 'short', year: 'numeric' })}`;
}

/** The same for a column of dates, where one month alone is short too: "Apr 2012". */
export const getShortRangeText = (language: string, first: Month, last: Month): string =>
  first === last
    ? formatMonth(language, first, { month: 'short', year: 'numeric' })
    : getMonthRangeText(language, first, last);

/** A number of months in words, such as "2 years and 1 month", on one line: a number must not lose its unit. */
export function getDurationText(language: string, monthCount: number): string {
  const counts = [
    { count: Math.floor(monthCount / MONTHS_PER_YEAR), unit: 'year' },
    { count: monthCount % MONTHS_PER_YEAR, unit: 'month' },
  ];
  const words = counts
    .filter(({ count }) => count > 0)
    .map(({ count, unit }) => count.toLocaleString(language, { style: 'unit', unit, unitDisplay: 'long' }));
  return new Intl.ListFormat(language).format(words).replaceAll(' ', '\u00A0');
}

/** When an event took place: since a month, in one month, or from one month to another, with the duration. */
export function getEventPeriodText(
  t: (key: 'event_since', options: { date: string }) => string,
  language: string,
  { first, isOngoing, last }: EventPeriod,
): string {
  if (isOngoing) return t('event_since', { date: getMonthText(language, first) });
  if (first === last) return getMonthText(language, first);
  return joinFacts([getMonthRangeText(language, first, last), getDurationText(language, last - first + 1)]);
}
