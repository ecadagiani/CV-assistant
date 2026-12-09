import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';
import type { ChartData } from 'src/utils/chartData';

/** A figure of the dashboard, already formatted. */
export type StatsNumber = {
  /** The collection the figure counts: its card links to the list. */
  resource?: AdminResourceName;
  /** Its width on a wide screen; a phone shows every card full width. */
  span: 'half' | 'quarter';
  title: string;
  value: string;
};

/** A chart of the dashboard. */
export type StatsChart = {
  /** A line under the title: what a lone series counts, or how to use the legend. */
  caption?: string;
  chart: ChartData;
  title: string;
};
