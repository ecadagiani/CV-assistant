import type { Line, LineChartData } from 'src/utils/chartData';

type DailyChart<Day> = {
  /** Each day adds up the ones before. A day without a value adds nothing. */
  cumulative?: true;
  days: readonly Day[];
  /** `read` gives the value of a day. The line breaks at a day without one. */
  lines: readonly ({ read: (day: Day) => null | number | undefined } & Omit<Line, 'values'>)[];
} & Omit<LineChartData, 'labels' | 'lines' | 'type'>;

/** A line chart with a point per day. */
export function dailyChart<Day extends { date: string }>(chart: DailyChart<Day>): LineChartData {
  const { cumulative, days, lines, ...options } = chart;
  return {
    // a lone line has no legend: the caption names it
    ...(lines.length === 1 && { caption: lines[0]?.label }),
    ...options,
    labels: days.map((day) => day.date),
    lines: lines.map(({ read, ...line }) => {
      const values = days.map((day) => read(day) ?? null);
      return { ...line, values: cumulative ? addUp(values) : values };
    }),
    type: 'line',
  };
}

function addUp(values: readonly (null | number)[]): number[] {
  let total = 0;
  return values.map((value) => {
    total += value ?? 0;
    return total;
  });
}
