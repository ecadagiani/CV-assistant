import type { AdminDayIds, AdminStats } from '@cv-assistant/contract/admin.ts';
import type { LineChartData, LineSeries } from 'src/utils/chartData';

import { getMultipleLines } from 'src/features/dashboard/multipleLineRows';

import type { StatsChart } from './types';

/** The running total of daily values; a day without a value adds 0. */
export function cumulate(values: readonly (null | number | undefined)[]): number[] {
  let total = 0;
  return values.map((value) => (total += value ?? 0));
}

function lineChart(
  title: string,
  days: readonly { date: string }[],
  datasets: LineSeries[],
  options: { caption?: string } & Omit<LineChartData, 'datasets' | 'labels' | 'type'> = {},
): StatsChart {
  const { caption, ...axes } = options;
  return {
    ...(caption !== undefined && { caption }),
    chart: { datasets, labels: days.map((day) => day.date), type: 'line', ...axes },
    title,
  };
}

/** A chart of one count: no legend, the caption says what it counts. */
function singleLineChart(title: string, days: readonly { date: string }[], label: string, data: LineSeries['data']) {
  return lineChart(title, days, [{ data, label }], { caption: label, yCounts: true });
}

export function getFallbackChart({ nbFallbackNErrorPerDayEvolution: days }: AdminStats): StatsChart {
  return lineChart(
    'Timeouts, fallbacks and errors over the last month',
    days,
    [
      { data: days.map((day) => day.isFallback), label: 'Fallbacks (LLM quota spent)' },
      { data: days.map((day) => day.isLlmTimeout), label: 'Timeouts (LLM)' },
      { data: days.map((day) => day.isError), label: 'Errors' },
    ],
    { yCounts: true },
  );
}

/** Minimum, quartiles and maximum per day, on a logarithmic scale: the median is a few hundred ms, the maximum seconds. */
export function getComputeTimeChart({ messageProcessDurationPerDayEvolution: days = [] }: AdminStats): StatsChart {
  // processDurationPercentile is [firstQuartile, median, thirdQuartile]
  const quartile = (index: number) => days.map((day) => day.processDurationPercentile?.[index] ?? null);
  return lineChart(
    'Message compute time over the last month',
    days,
    [
      { data: days.map((day) => day.processDurationMin ?? null), label: 'Minimum' },
      { data: quartile(0), label: '1st quartile' },
      { data: quartile(1), label: 'Median' },
      { data: quartile(2), label: '3rd quartile' },
      { data: days.map((day) => day.processDurationMax ?? null), label: 'Maximum' },
    ],
    { ordinal: true, yScale: 'logarithmic', yTitle: 'Milliseconds' },
  );
}

/** Tokens and intent requests on a logarithmic left axis, the price in dollars on the right one. */
export function getTokensChart({ pricePerDayEvolution: days = [] }: AdminStats): StatsChart {
  return lineChart(
    'Tokens and price (cumulative) over the last month',
    days,
    [
      { data: cumulate(days.map((day) => day.embeddingTokens)), label: 'Embedding tokens' },
      { data: cumulate(days.map((day) => day.largeCompletionTokens)), label: 'Large completion tokens' },
      { data: cumulate(days.map((day) => day.slimCompletionTokens)), label: 'Slim completion tokens' },
      { data: cumulate(days.map((day) => day.nbIntentRequest)), label: 'Intent requests' },
      { data: cumulate(days.map((day) => day.price)), label: 'Price ($, right axis)', rightAxis: true },
    ],
    { rightAxis: { title: 'Price ($)', unit: 'dollar' }, yScale: 'logarithmic', yTitle: 'Tokens / requests' },
  );
}

export function getNewUsersChart({ nbNewUserPerDayEvolution: days }: AdminStats): StatsChart {
  return singleLineChart(
    'New users (cumulative) over the year',
    days,
    'New users',
    cumulate(days.map((day) => day.count)),
  );
}

const LIVE_CONVERSATIONS = 'Conversations with at least one message that day';

export function getActivityMonthChart({ nbLiveConversationPerDayEvolutionLastMonth: days }: AdminStats): StatsChart {
  return singleLineChart(
    'Activity over the last month',
    days,
    LIVE_CONVERSATIONS,
    days.map((day) => day.count ?? 0),
  );
}

export function getActivityYearChart({ nbLiveConversationPerDayEvolutionLastYear: days }: AdminStats): StatsChart {
  return singleLineChart(
    'Activity (cumulative) over the last year',
    days,
    LIVE_CONVERSATIONS,
    cumulate(days.map((day) => day.count)),
  );
}

export function getLlmAnswersChart({ nbLlmResponsePerDayEvolution: days = [] }: AdminStats): StatsChart {
  return lineChart(
    'LLM answers over the last 3 months',
    days,
    [
      { data: days.map((day) => day.isLargeGenerated), label: 'Large' },
      { data: days.map((day) => day.isSlimGenerated), label: 'Slim' },
      { data: days.map((day) => day.isCached), label: 'Cache' },
    ],
    { yCounts: true },
  );
}

/** A day without a conversation has no average: it keeps the one of the day before, 0 before the first one. */
export function getAverageLengthChart({ averageConversationLengthPerDayEvolution: days }: AdminStats): StatsChart {
  let previous = 0;
  const averages = days.map(({ average }) => (previous = average ?? previous));
  const label = 'Average number of messages';
  // an average keeps its decimals on the axis
  return lineChart('Average conversation length over the year', days, [{ data: averages, label }], { caption: label });
}

export function getContactsChart({ nbUserAskContactPerDayEvolution: days }: AdminStats): StatsChart {
  return singleLineChart(
    'Users who asked for contact (cumulative) over the last 3 months',
    days,
    'Users who asked for contact',
    cumulate(days.map((day) => day.count)),
  );
}

/** The lines a multi-series chart shows at first: past 8 colors, series are told apart by their dash. */
export const VISIBLE_SERIES = 8;

/** One cumulative line per id; the largest ones show, the others start hidden until their legend item is clicked. */
function multipleLineChart(title: string, data: readonly AdminDayIds[]): StatsChart {
  const { datasets, labels } = getMultipleLines(data, true);
  const caption =
    datasets.length > VISIBLE_SERIES
      ? `The ${VISIBLE_SERIES} largest of ${datasets.length} series are shown: click a legend item to show or hide a series.`
      : 'Click a legend item to show or hide a series.';
  return {
    caption,
    chart: {
      datasets: datasets.map((series, index) => (index < VISIBLE_SERIES ? series : { ...series, hidden: true })),
      labels,
      type: 'line',
      yCounts: true,
    },
    title,
  };
}

/** The 3 charts of a count per id: conversation origins, questionIds and responseIds. */
export function getMultipleLineCharts(stats: AdminStats): StatsChart[] {
  return [
    multipleLineChart(
      'Conversation origins (cumulative) over the last 3 months',
      stats.originPerDayEvolution.map(({ date, origins }) => ({ date, ids: origins })),
    ),
    multipleLineChart('QuestionIds (cumulative) per day over the last 3 months', stats.nbQuestionIdPerDayEvolution),
    multipleLineChart('ResponseIds (cumulative) per day over the last 3 months', stats.nbResponseIdPerDayEvolution),
  ];
}
