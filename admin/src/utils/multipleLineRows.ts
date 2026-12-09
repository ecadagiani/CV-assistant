import type { AdminDayIds } from '@cv-assistant/contract/admin.ts';

type MultipleLines = { datasets: { data: number[]; label: string }[]; labels: string[] };

/**
 * One line per id counted in the series (question id, response id, origin): the count of the id each day, 0 on a day
 * without it. Cumulative counts add up the days before. Lines come largest total first, so that the colors of the
 * chart, given in order, go to the ids that matter most.
 */
export function getMultipleLines(data: readonly AdminDayIds[], cumulative: boolean): MultipleLines {
  const ids = Array.from(new Set(data.flatMap((day) => Object.keys(day.ids ?? {}))));
  const datasets = ids.map((id) => {
    let total = 0;
    const counts = data.map((day) => {
      const count = day.ids?.[id] ?? 0;
      total += count;
      return cumulative ? total : count;
    });
    return { data: counts, label: id, total };
  });
  // a stable sort: ids of the same total keep the order of their first appearance
  datasets.sort((a, b) => b.total - a.total);
  return {
    datasets: datasets.map(({ data: counts, label }) => ({ data: counts, label })),
    labels: data.map((day) => day.date),
  };
}
