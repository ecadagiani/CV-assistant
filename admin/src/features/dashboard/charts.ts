import type { AdminStats } from '@cv-assistant/contract/admin.ts';
import type { ChartData } from 'src/utils/chartData';

import { dailyChart } from './dailyChart';
import { idChart } from './idChart';
import { pieChart } from './pieChart';

const LIVE_CONVERSATIONS = 'Conversations with at least one message that day';

/** The charts of the dashboard, in order. */
export function getCharts(stats: AdminStats): ChartData[] {
  return [
    dailyChart({
      days: stats.nbFallbackNErrorPerDayEvolution,
      leftAxis: { wholeNumbers: true },
      lines: [
        { label: 'Fallbacks (LLM quota spent)', read: (day) => day.isFallback },
        { label: 'Timeouts (LLM)', read: (day) => day.isLlmTimeout },
        { label: 'Errors', read: (day) => day.isError },
      ],
      title: 'Timeouts, fallbacks and errors over the last month',
    }),
    dailyChart({
      days: stats.messageProcessDurationPerDayEvolution ?? [],
      // logarithmic: the median is a few hundred milliseconds, the maximum several seconds
      leftAxis: { scale: 'logarithmic', title: 'Milliseconds' },
      lines: [
        { label: 'Minimum', read: (day) => day.processDurationMin },
        { label: '1st quartile', read: (day) => day.processDurationPercentile?.[0] },
        { label: 'Median', read: (day) => day.processDurationPercentile?.[1] },
        { label: '3rd quartile', read: (day) => day.processDurationPercentile?.[2] },
        { label: 'Maximum', read: (day) => day.processDurationMax },
      ],
      ordered: true,
      title: 'Message compute time over the last month',
    }),
    dailyChart({
      cumulative: true,
      days: stats.pricePerDayEvolution ?? [],
      leftAxis: { scale: 'logarithmic', title: 'Tokens / requests' },
      lines: [
        { label: 'Embedding tokens', read: (day) => day.embeddingTokens },
        { label: 'Large completion tokens', read: (day) => day.largeCompletionTokens },
        { label: 'Slim completion tokens', read: (day) => day.slimCompletionTokens },
        { label: 'Intent requests', read: (day) => day.nbIntentRequest },
        { axis: 'right', label: 'Price ($, right axis)', read: (day) => day.price },
      ],
      rightAxis: { title: 'Price ($)', unit: 'dollar' },
      title: 'Tokens and price (cumulative) over the last month',
    }),
    dailyChart({
      cumulative: true,
      days: stats.nbNewUserPerDayEvolution,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: 'New users', read: (day) => day.count }],
      title: 'New users (cumulative) over the year',
    }),
    pieChart(
      'Countries of the conversations',
      stats.ipCountryRepartition.map(({ count, country }) => ({ count, label: country })),
    ),
    pieChart(
      'Origins of the conversations',
      stats.originRepartition.map(({ count, origin }) => ({ count, label: origin })),
    ),
    dailyChart({
      days: stats.nbLiveConversationPerDayEvolutionLastMonth,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: LIVE_CONVERSATIONS, read: (day) => day.count ?? 0 }],
      title: 'Activity over the last month',
    }),
    dailyChart({
      cumulative: true,
      days: stats.nbLiveConversationPerDayEvolutionLastYear,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: LIVE_CONVERSATIONS, read: (day) => day.count }],
      title: 'Activity (cumulative) over the last year',
    }),
    dailyChart({
      days: stats.nbLlmResponsePerDayEvolution ?? [],
      leftAxis: { wholeNumbers: true },
      lines: [
        { label: 'Large', read: (day) => day.isLargeGenerated },
        { label: 'Slim', read: (day) => day.isSlimGenerated },
        { label: 'Cache', read: (day) => day.isCached },
      ],
      title: 'LLM answers over the last 3 months',
    }),
    dailyChart({
      days: holdAverage(stats.averageConversationLengthPerDayEvolution),
      lines: [{ label: 'Average number of messages', read: (day) => day.average }],
      title: 'Average conversation length over the year',
    }),
    dailyChart({
      cumulative: true,
      days: stats.nbUserAskContactPerDayEvolution,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: 'Users who asked for contact', read: (day) => day.count }],
      title: 'Users who asked for contact (cumulative) over the last 3 months',
    }),
    idChart(
      'Conversation origins (cumulative) over the last 3 months',
      stats.originPerDayEvolution.map(({ date, origins }) => ({ date, ids: origins })),
    ),
    idChart('QuestionIds (cumulative) per day over the last 3 months', stats.nbQuestionIdPerDayEvolution),
    idChart('ResponseIds (cumulative) per day over the last 3 months', stats.nbResponseIdPerDayEvolution),
  ];
}

/** A day without a conversation has no average: it keeps the one of the day before, 0 at first. */
function holdAverage(days: AdminStats['averageConversationLengthPerDayEvolution']) {
  let last = 0;
  return days.map(({ average, date }) => {
    last = average ?? last;
    return { average: last, date };
  });
}
