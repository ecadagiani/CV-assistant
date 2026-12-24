import { describe, expect, it } from 'vitest';

import { STATS_SAMPLE } from '../../../test/statsSample';
import { getCharts } from './charts';

describe('getCharts', () => {
  it('should give the charts in the order of the dashboard', () => {
    expect(getCharts(STATS_SAMPLE).map((chart) => chart.title)).toStrictEqual([
      'Timeouts, fallbacks and errors over the last month',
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

  it('should break the lines of the compute time on a day without messages', () => {
    const chart = getCharts(STATS_SAMPLE).find(({ title }) => title === 'Message compute time over the last month');

    expect(chart).toMatchObject({
      lines: [
        { label: 'Minimum', values: [35, null, 28] },
        { label: '1st quartile', values: [180, null, 150] },
        { label: 'Median', values: [320, null, 290] },
        { label: '3rd quartile', values: [900, null, 700] },
        { label: 'Maximum', values: [4200, null, 3100] },
      ],
    });
  });

  it('should draw the activity at 0 on a day without conversations', () => {
    const activity = [{ count: 2, date: '2026-11-01' }, { date: '2026-11-02' }];

    const charts = getCharts({ ...STATS_SAMPLE, nbLiveConversationPerDayEvolutionLastMonth: activity });

    expect(charts).toContainEqual(
      expect.objectContaining({
        lines: [{ label: 'Conversations with at least one message that day', values: [2, 0] }],
      }),
    );
  });

  it('should keep the last average length on a day without conversations', () => {
    const chart = getCharts(STATS_SAMPLE).find(({ title }) => title === 'Average conversation length over the year');

    expect(chart).toMatchObject({ lines: [{ values: [3.5, 3.5, 5] }] });
  });

  it('should draw the price on the axis of the dollars', () => {
    const chart = getCharts(STATS_SAMPLE).find(({ title }) => title.startsWith('Tokens and price'));

    expect(chart).toMatchObject({
      lines: [{}, {}, {}, {}, { axis: 'right', values: [0.0125, 0.0125, 0.02] }],
      rightAxis: { title: 'Price ($)', unit: 'dollar' },
    });
  });
});
