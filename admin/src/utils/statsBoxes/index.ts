/**
 * The figures and charts of the dashboard, built from GET /api/admin/stats, in the order of the AdminJS dashboard.
 */
import type { AdminStats } from 'contract/admin';

import type { StatsChart, StatsNumber } from './types.ts';

import {
  getActivityMonthChart,
  getActivityYearChart,
  getAverageLengthChart,
  getComputeTimeChart,
  getContactsChart,
  getFallbackChart,
  getLlmAnswersChart,
  getMultipleLineCharts,
  getNewUsersChart,
  getTokensChart,
} from './lines.ts';
import { getStatsNumbers } from './numbers.ts';
import { getCountriesChart, getOriginsChart } from './pies.ts';

export type { StatsChart, StatsNumber } from './types.ts';

export function getStatsBoxes(stats: AdminStats): { charts: StatsChart[]; numbers: StatsNumber[] } {
  return {
    charts: [
      getFallbackChart(stats),
      getComputeTimeChart(stats),
      getTokensChart(stats),
      getNewUsersChart(stats),
      getCountriesChart(stats),
      getOriginsChart(stats),
      getActivityMonthChart(stats),
      getActivityYearChart(stats),
      getLlmAnswersChart(stats),
      getAverageLengthChart(stats),
      getContactsChart(stats),
      ...getMultipleLineCharts(stats),
    ],
    numbers: getStatsNumbers(stats),
  };
}
