/** A period that does not count in a duration. */
export type TimeSkip = {
  end: Date;
  start: Date;
};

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

/** The text of an ongoing event in place of its duration, such as "Since January 2025". */
export function getSinceDateText<Text>(
  t: (key: 'eventSince', options: { date: string }) => Text,
  language: string,
  start: Date,
): Text {
  return t('eventSince', { date: start.toLocaleString(language, { month: 'long', year: 'numeric' }) });
}
