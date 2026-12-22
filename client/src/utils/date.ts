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

/** A period that does not count in a duration. */
export type TimeSkip = {
  end: Date;
  start: Date;
};

/**
 * The date of an event, at the visitor's midnight of the day it has in UTC. The API sends a month as its first day at
 * midnight UTC, which is still the month before on a clock west of UTC. The result reads and compares in local time,
 * like today's date.
 */
export function parseEventDate(date: string): Date {
  const utcDate = new Date(date);
  return new Date(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate());
}

export function getNbMonthsBetweenDates(startDate: Date, endDate: Date, timeSkips: TimeSkip[] = []): number {
  const nbMonth = endDate.getMonth() - startDate.getMonth() + 12 * (endDate.getFullYear() - startDate.getFullYear());

  return (
    nbMonth -
    timeSkips.reduce(
      (acc, timeSkip) =>
        // deepcode ignore MissingArgument: last argument (timeSkips) is optional
        acc + getNbMonthsBetweenDates(timeSkip.start, timeSkip.end) - 1,
      0,
    )
  );
}

/** `t` is the part of the i18next `t` that the duration text needs. */
export function getDateDurationText<Text>(
  t: (key: 'eventDuration', options: { context: string; months: number; years: number }) => Text,
  start: Date | null | undefined,
  end: Date | null | undefined,
): Text | undefined {
  if (!start || !end) return undefined;

  let yearContext = '';
  const eventDuration = getNbMonthsBetweenDates(start, end);
  if (Math.floor(eventDuration / 12) > 0) {
    yearContext += `Year${Math.floor(eventDuration / 12) === 1 ? 'One' : 'Plural'}`;
  }
  let monthContext = '';
  if (eventDuration % 12 > 0) {
    monthContext += `Month${eventDuration % 12 === 1 ? 'One' : 'Plural'}`;
  }
  return t('eventDuration', {
    context: yearContext + monthContext,
    months: eventDuration % 12,
    years: Math.floor(eventDuration / 12),
  });
}

/**
 * The text of an ongoing event in place of its duration, such as "Since January 2025",
 * or "From January 2027" when it starts after the month of `now`.
 */
export function getSinceDateText<Text>(
  t: (key: 'eventFrom' | 'eventSince', options: { date: string }) => Text,
  language: string,
  start: Date,
  now = new Date(),
): Text {
  const date = start.toLocaleString(language, { month: 'long', year: 'numeric' });
  const startsLater = start >= new Date(now.getFullYear(), now.getMonth() + 1);
  return t(startsLater ? 'eventFrom' : 'eventSince', { date });
}

/**
 * Whether an event goes on today. `end` wins over `ongoing`: an event with both ended,
 * and is shown as a normal period.
 */
export function isOngoing(event: { end?: Date | string | undefined; ongoing?: boolean | undefined }): boolean {
  return !!event.ongoing && !event.end;
}

/** The date text of an event: "Since <month>" while it goes on, else its duration, if it has an end. */
export function getEventPeriodText<Text>(
  t: Parameters<typeof getDateDurationText<Text>>[0] & Parameters<typeof getSinceDateText<Text>>[0],
  language: string,
  event: { end?: Date | undefined; ongoing?: boolean | undefined; start: Date },
  now = new Date(),
): Text | undefined {
  return isOngoing(event)
    ? getSinceDateText(t, language, event.start, now)
    : getDateDurationText(t, event.start, event.end);
}
