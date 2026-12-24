export type Line = {
  /** On the left axis by default. */
  axis?: 'right';
  /** Waits for a click on the legend to show. */
  hidden?: boolean;
  label: string;
  /** One per label of the chart. The line breaks at a null. */
  values: readonly (null | number)[];
};

export type LineChartData = {
  /** A sentence above the chart. */
  caption?: string | undefined;
  labels: readonly string[];
  leftAxis?: { scale?: 'logarithmic'; title?: string; wholeNumbers?: true };
  lines: readonly Line[];
  /** The lines have an order, such as quantiles: their colors go from light to dark. */
  ordered?: true;
  rightAxis?: { title: string; unit: 'dollar' };
  title: string;
  type: 'line';
};

export type PieChartData = {
  labels: readonly string[];
  /** The last slice adds up the smallest ones: it has no color. */
  lastIsOther?: true;
  title: string;
  type: 'pie';
  values: readonly number[];
};

export type ChartData = LineChartData | PieChartData;

/** Whether a chart has nothing to draw. A line at 0 is something. */
export function isChartEmpty(chart: ChartData): boolean {
  if (chart.type === 'pie') return !chart.values.some((value) => value > 0);
  return chart.lines.every((line) => line.values.every((value) => value === null));
}
