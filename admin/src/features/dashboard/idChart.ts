import type { AdminDayIds } from '@cv-assistant/contract/admin.ts';
import type { LineChartData } from 'src/utils/chartData';

import { dailyChart } from './dailyChart';

/** More lines than that cannot be told apart: the smallest ones wait for a click on the legend. */
const LINES_SHOWN = 8;

/** A line per id: how many times it was counted so far. */
export function idChart(title: string, days: readonly AdminDayIds[]): LineChartData {
  const ids = rankIds(days);
  return dailyChart({
    caption:
      ids.length > LINES_SHOWN
        ? `The ${LINES_SHOWN} largest of ${ids.length} series are shown: click a legend item to show or hide a series.`
        : 'Click a legend item to show or hide a series.',
    cumulative: true,
    days,
    leftAxis: { wholeNumbers: true },
    lines: ids.map((id, index) => ({
      hidden: index >= LINES_SHOWN,
      label: id,
      read: (day: AdminDayIds) => day.ids?.[id],
    })),
    title,
  });
}

/** The ids of all the days, the most counted first. */
function rankIds(days: readonly AdminDayIds[]): string[] {
  const totals = new Map<string, number>();
  days
    .flatMap((day) => Object.entries(day.ids ?? {}))
    .forEach(([id, count]) => {
      totals.set(id, (totals.get(id) ?? 0) + count);
    });
  return [...totals].sort(([, a], [, b]) => b - a).map(([id]) => id);
}
