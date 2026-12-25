import { describe, expect, it } from 'vitest';

import { STATS_EMPTY } from '../../../test/statsSample';
import { getCharts } from './charts';

describe('getCharts', () => {
  it('should give the charts in the order of the dashboard', () => {
    expect(getCharts(STATS_EMPTY).map((chart) => chart.title)).toStrictEqual([
      'Failed answers over the last month',
      'Message compute time over the last month',
      'Tokens and price (cumulative) over the last month',
      'New users (cumulative) over the year',
      'Countries of the conversations',
      'Origins of the conversations',
      'Activity over the last month',
      'Activity (cumulative) over the last year',
      'LLM answers over the last 3 months',
      'Average conversation length over the year',
      'Users who asked for contact (cumulative) over the last 3 months',
      'Conversation origins (cumulative) over the last 3 months',
      'QuestionIds (cumulative) per day over the last 3 months',
      'ResponseIds (cumulative) per day over the last 3 months',
    ]);
  });

  it.each([
    ['New users (cumulative) over the year', { newUsersPerDay: [{ count: 3, date: '2026-11-01' }] }, '2026-11-01'],
    ['Countries of the conversations', { conversationsByCountry: [{ count: 3, country: 'France' }] }, 'France'],
    ['Origins of the conversations', { conversationsByOrigin: [{ count: 3, origin: 'github' }] }, 'github'],
    [
      'Activity (cumulative) over the last year',
      { liveConversationsPerDayLastYear: [{ count: 3, date: '2026-11-01' }] },
      '2026-11-01',
    ],
    [
      'Users who asked for contact (cumulative) over the last 3 months',
      { contactingUsersPerDay: [{ count: 3, date: '2026-11-01' }] },
      '2026-11-01',
    ],
    [
      'Conversation origins (cumulative) over the last 3 months',
      { originsPerDay: [{ date: '2026-11-01', origins: { github: 3 } }] },
      '2026-11-01',
    ],
    [
      'QuestionIds (cumulative) per day over the last 3 months',
      { questionIdsPerDay: [{ date: '2026-11-01', ids: { Q_SKILLS: 3 } }] },
      '2026-11-01',
    ],
    [
      'ResponseIds (cumulative) per day over the last 3 months',
      { responseIdsPerDay: [{ date: '2026-11-01', ids: { R_LLM: 3 } }] },
      '2026-11-01',
    ],
  ])('should draw "%s" when only its own series holds something', (title, series, label) => {
    expect(getCharts({ ...STATS_EMPTY, ...series })).toContainEqual(
      expect.objectContaining({ labels: [label], title }),
    );
  });

  it('should draw a line for each kind of failed answer', () => {
    const failuresPerDay = [
      { date: '2026-11-01', errors: 1, llmTimeouts: 2, quotaSpent: 3 },
      { date: '2026-11-02', errors: 4, llmTimeouts: 5, quotaSpent: 6 },
    ];

    expect(getCharts({ ...STATS_EMPTY, failuresPerDay })).toContainEqual(
      expect.objectContaining({
        lines: [
          { label: 'LLM quota spent', values: [3, 6] },
          { label: 'Timeouts (LLM)', values: [2, 5] },
          { label: 'Errors', values: [1, 4] },
        ],
        title: 'Failed answers over the last month',
      }),
    );
  });

  it('should break the lines of the compute time on a day without messages', () => {
    const answerDurationsPerDay = [
      { date: '2026-11-01', max: 4200, min: 35, quartiles: [180, 320, 900] },
      { date: '2026-11-02' },
      { date: '2026-11-03', max: 3100, min: 28, quartiles: [150, 290, 700] },
    ];

    expect(getCharts({ ...STATS_EMPTY, answerDurationsPerDay })).toContainEqual(
      expect.objectContaining({
        lines: [
          { label: 'Minimum', values: [35, null, 28] },
          { label: '1st quartile', values: [180, null, 150] },
          { label: 'Median', values: [320, null, 290] },
          { label: '3rd quartile', values: [900, null, 700] },
          { label: 'Maximum', values: [4200, null, 3100] },
        ],
        title: 'Message compute time over the last month',
      }),
    );
  });

  it('should add up the tokens and the price, drawn on the axis of the dollars', () => {
    const pricePerDay = [
      {
        date: '2026-11-01',
        embeddingTokens: 1000,
        intentRequests: 5,
        largeCompletionTokens: 200,
        price: 0.25,
        slimCompletionTokens: 30,
      },
      { date: '2026-11-02', price: null },
      {
        date: '2026-11-03',
        embeddingTokens: 2000,
        intentRequests: 6,
        largeCompletionTokens: 300,
        price: 0.5,
        slimCompletionTokens: 40,
      },
    ];

    expect(getCharts({ ...STATS_EMPTY, pricePerDay })).toContainEqual(
      expect.objectContaining({
        lines: [
          { label: 'Embedding tokens', values: [1000, 1000, 3000] },
          { label: 'Large completion tokens', values: [200, 200, 500] },
          { label: 'Slim completion tokens', values: [30, 30, 70] },
          { label: 'Intent requests', values: [5, 5, 11] },
          { axis: 'right', label: 'Price ($, right axis)', values: [0.25, 0.25, 0.75] },
        ],
        rightAxis: { title: 'Price ($)', unit: 'dollar' },
        title: 'Tokens and price (cumulative) over the last month',
      }),
    );
  });

  it('should draw the LLM answers by model size, with those of the cache', () => {
    const llmAnswersPerDay = [
      { date: '2026-11-01', fromCache: 1, large: 2, slim: 3 },
      { date: '2026-11-02', fromCache: 4, large: 5, slim: 6 },
    ];

    expect(getCharts({ ...STATS_EMPTY, llmAnswersPerDay })).toContainEqual(
      expect.objectContaining({
        lines: [
          { label: 'Large', values: [2, 5] },
          { label: 'Slim', values: [3, 6] },
          { label: 'Cache', values: [1, 4] },
        ],
        title: 'LLM answers over the last 3 months',
      }),
    );
  });

  it('should draw the activity at 0 on a day without conversations', () => {
    const activity = [{ count: 2, date: '2026-11-01' }, { date: '2026-11-02' }];

    const charts = getCharts({ ...STATS_EMPTY, liveConversationsPerDayLastMonth: activity });

    expect(charts).toContainEqual(
      expect.objectContaining({
        lines: [{ label: 'Conversations with at least one message that day', values: [2, 0] }],
      }),
    );
  });

  it('should keep the last average length on a day without conversations', () => {
    const averageConversationLengthPerDay = [
      { average: 3.5, date: '2026-11-01' },
      { date: '2026-11-02' },
      { average: 5, date: '2026-11-03' },
    ];

    expect(getCharts({ ...STATS_EMPTY, averageConversationLengthPerDay })).toContainEqual(
      expect.objectContaining({ lines: [{ label: 'Average number of messages', values: [3.5, 3.5, 5] }] }),
    );
  });
});
