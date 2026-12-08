/** A day of a series counted per id (question id, response id, origin). */
export type DayIds = {
  date: string;
  ids?: Record<string, number> | undefined;
};

/** Every id counted in the series, in the order of their first appearance. */
export function getAllIds(data: readonly DayIds[]): string[] {
  return Array.from(new Set(data.flatMap((day) => Object.keys(day.ids ?? {}))));
}

/**
 * The rows of a Google line chart with one line per given id: a header row, then the date and the
 * count of each id per day, 0 for an id absent that day. Cumulative counts add up the days before.
 */
export function getMultipleLineRows(
  data: readonly DayIds[],
  ids: readonly string[],
  cumulative: boolean,
): (number | string)[][] {
  const totals: Record<string, number> = {};
  const rows = data.map(({ date, ids: counts }) => [
    date,
    ...ids.map((id) => {
      const count = counts?.[id] ?? 0;
      if (!cumulative) return count;
      totals[id] = (totals[id] ?? 0) + count;
      return totals[id];
    }),
  ]);
  return [['Date', ...ids], ...rows];
}
