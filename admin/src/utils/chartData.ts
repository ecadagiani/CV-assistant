/**
 * What a chart draws, independent of the charting library: the Chart component turns it into a chart.js config.
 */

/** A line: one value per label, null where there is none (the line breaks there). */
export type LineSeries = {
  data: readonly (null | number)[];
  /** Starts hidden: a click on its legend item shows it. */
  hidden?: true;
  label: string;
  /** Reads its values on the right axis. */
  rightAxis?: true;
};

export type LineChartData = {
  datasets: readonly LineSeries[];
  labels: readonly string[];
  /** Colors the series along one ramp, lightest first: for ordered series, such as quantiles. */
  ordinal?: true;
  /** The axis of the series marked `rightAxis`. */
  rightAxis?: { title: string; unit: 'dollar' };
  type: 'line';
  /** The left axis counts things: its ticks are whole numbers only. */
  yCounts?: true;
  /** Logarithmic for series of very different sizes; values of 0 or less are not drawn. */
  yScale?: 'logarithmic';
  yTitle?: string;
};

export type PieChartData = {
  data: readonly number[];
  labels: readonly string[];
  /** The last slice is the sum of the smallest ones: drawn in a neutral color. */
  lastIsOther?: true;
  type: 'pie';
};

export type ChartData = LineChartData | PieChartData;

/** True when the chart would draw nothing: no day, no series, no value, or a pie whose slices add up to 0. */
export function isChartEmpty(chart: ChartData): boolean {
  if (chart.type === 'pie') return !chart.data.some((value) => value > 0);
  if (chart.labels.length === 0) return true;
  return !chart.datasets.some((series) => series.data.some((value) => value !== null));
}
