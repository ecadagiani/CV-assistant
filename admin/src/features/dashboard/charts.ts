import type { AdminStats } from '@cv-assistant/contract/admin.ts';
import type { ChartData } from 'src/utils/chartData';

import { dailyChart } from './dailyChart';
import { idChart } from './idChart';
import { pieChart } from './pieChart';

const LIVE_CONVERSATIONS = 'Conversations with at least one message that day';

export function getCharts(stats: AdminStats): ChartData[] {
  return [
    dailyChart({
      days: stats.failuresPerDay,
      leftAxis: { wholeNumbers: true },
      lines: [
        { label: 'LLM quota spent', read: (day) => day.quotaSpent },
        { label: 'Timeouts (LLM)', read: (day) => day.llmTimeouts },
        { label: 'Errors', read: (day) => day.errors },
      ],
      title: 'Failed answers over the last month',
    }),
    dailyChart({
      days: stats.answerDurationsPerDay,
      // logarithmic: the median is a few hundred milliseconds, the maximum several seconds
      leftAxis: { scale: 'logarithmic', title: 'Milliseconds' },
      lines: [
        { label: 'Minimum', read: (day) => day.min },
        { label: '1st quartile', read: (day) => day.quartiles?.[0] },
        { label: 'Median', read: (day) => day.quartiles?.[1] },
        { label: '3rd quartile', read: (day) => day.quartiles?.[2] },
        { label: 'Maximum', read: (day) => day.max },
      ],
      ordered: true,
      title: 'Message compute time over the last month',
    }),
    dailyChart({
      cumulative: true,
      days: stats.pricePerDay,
      leftAxis: { scale: 'logarithmic', title: 'Tokens / requests' },
      lines: [
        { label: 'Embedding tokens', read: (day) => day.embeddingTokens },
        { label: 'Large completion tokens', read: (day) => day.largeCompletionTokens },
        { label: 'Slim completion tokens', read: (day) => day.slimCompletionTokens },
        { label: 'Intent requests', read: (day) => day.intentRequests },
        { axis: 'right', label: 'Price ($, right axis)', read: (day) => day.price },
      ],
      rightAxis: { title: 'Price ($)', unit: 'dollar' },
      title: 'Tokens and price (cumulative) over the last month',
    }),
    dailyChart({
      cumulative: true,
      days: stats.newUsersPerDay,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: 'New users', read: (day) => day.count }],
      title: 'New users (cumulative) over the year',
    }),
    pieChart(
      'Countries of the conversations',
      stats.conversationsByCountry.map(({ count, country }) => ({ count, label: country })),
    ),
    pieChart(
      'Origins of the conversations',
      stats.conversationsByOrigin.map(({ count, origin }) => ({ count, label: origin })),
    ),
    dailyChart({
      days: stats.liveConversationsPerDayLastMonth,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: LIVE_CONVERSATIONS, read: (day) => day.count ?? 0 }],
      title: 'Activity over the last month',
    }),
    dailyChart({
      cumulative: true,
      days: stats.liveConversationsPerDayLastYear,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: LIVE_CONVERSATIONS, read: (day) => day.count }],
      title: 'Activity (cumulative) over the last year',
    }),
    dailyChart({
      days: stats.llmAnswersPerDay,
      leftAxis: { wholeNumbers: true },
      lines: [
        { label: 'Large', read: (day) => day.large },
        { label: 'Slim', read: (day) => day.slim },
        { label: 'Cache', read: (day) => day.fromCache },
      ],
      title: 'LLM answers over the last 3 months',
    }),
    dailyChart({
      days: holdAverage(stats.averageConversationLengthPerDay),
      lines: [{ label: 'Average number of messages', read: (day) => day.average }],
      title: 'Average conversation length over the year',
    }),
    dailyChart({
      cumulative: true,
      days: stats.contactingUsersPerDay,
      leftAxis: { wholeNumbers: true },
      lines: [{ label: 'Users who asked for contact', read: (day) => day.count }],
      title: 'Users who asked for contact (cumulative) over the last 3 months',
    }),
    idChart(
      'Conversation origins (cumulative) over the last 3 months',
      stats.originsPerDay.map(({ date, origins }) => ({ date, ids: origins })),
    ),
    idChart('QuestionIds (cumulative) per day over the last 3 months', stats.questionIdsPerDay),
    idChart('ResponseIds (cumulative) per day over the last 3 months', stats.responseIdsPerDay),
  ];
}

/** A day without a conversation has no average: it keeps the one of the day before, 0 at first. */
function holdAverage(days: AdminStats['averageConversationLengthPerDay']) {
  let last = 0;
  return days.map(({ average, date }) => {
    last = average ?? last;
    return { average: last, date };
  });
}
