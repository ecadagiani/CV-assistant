import { describe, expect, it } from 'vitest';

import { isChartEmpty } from 'src/utils/chartData';

import { STATS_EMPTY, STATS_SAMPLE } from '../../../test/statsSample.ts';
import { getStatsBoxes } from './index.ts';

describe('getStatsBoxes', () => {
  it('lists the charts in their dashboard order: failures and costs, visitors, activity, counts per id', () => {
    expect(getStatsBoxes(STATS_SAMPLE).charts.map((box) => [box.chart.type, box.title])).toStrictEqual([
      ['line', 'Timeouts, fallbacks and errors over the last month'],
      ['line', 'Message compute time over the last month'],
      ['line', 'Tokens and price (cumulative) over the last month'],
      ['line', 'New users (cumulative) over the year'],
      ['pie', 'Countries of the conversations'],
      ['pie', 'Origins of the conversations'],
      ['line', 'Activity over the last month'],
      ['line', 'Activity (cumulative) over the last year'],
      ['line', 'LLM answers over the last 3 months'],
      ['line', 'Average conversation length over the year'],
      ['line', 'Users who asked for contact (cumulative) over the last 3 months'],
      ['line', 'Conversation origins (cumulative) over the last 3 months'],
      ['line', 'QuestionIds (cumulative) per day over the last 3 months'],
      ['line', 'ResponseIds (cumulative) per day over the last 3 months'],
    ]);
  });

  it('gives every chart a label per day and a value per label', () => {
    for (const { chart } of getStatsBoxes(STATS_SAMPLE).charts) {
      const lengths = chart.type === 'pie' ? [chart.data.length] : chart.datasets.map((series) => series.data.length);

      expect(lengths.every((length) => length === chart.labels.length)).toBe(true);
    }
  });

  it('gives only empty charts for a new database', () => {
    const { charts, numbers } = getStatsBoxes(STATS_EMPTY);

    expect(numbers).toHaveLength(6);
    expect(charts.filter(({ chart }) => !isChartEmpty(chart))).toStrictEqual([]);
  });
});
