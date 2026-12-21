import { describe, expect, it } from 'vitest';

import { STATS_EMPTY, STATS_SAMPLE } from '../../../test/statsSample.ts';
import {
  cumulate,
  getActivityYearChart,
  getAverageLengthChart,
  getComputeTimeChart,
  getFallbackChart,
  getMultipleLineCharts,
  getTokensChart,
  VISIBLE_SERIES,
} from './lines.ts';

const LABELS = ['2026-11-01', '2026-11-02', '2026-11-03'];

describe('cumulate', () => {
  it('adds up the days before, a missing value adding 0', () => {
    expect(cumulate([2, undefined, null, 3])).toStrictEqual([2, 2, 2, 5]);
  });
});

describe('line charts', () => {
  it('gives one line per kind of failure', () => {
    expect(getFallbackChart(STATS_SAMPLE)).toStrictEqual({
      chart: {
        datasets: [
          { data: [2, 0, 3], label: 'Fallbacks (LLM quota spent)' },
          { data: [1, 0, 0], label: 'Timeouts (LLM)' },
          { data: [0, 1, 0], label: 'Errors' },
        ],
        labels: LABELS,
        type: 'line',
        yCounts: true,
      },
      title: 'Timeouts, fallbacks and errors over the last month',
    });
  });

  it('turns the compute time into 5 ordered lines, with a gap on a day without message', () => {
    const { chart } = getComputeTimeChart(STATS_SAMPLE);

    expect(chart).toMatchObject({ ordinal: true, yScale: 'logarithmic' });
    expect(chart.type === 'line' && chart.datasets).toStrictEqual([
      { data: [35, null, 28], label: 'Minimum' },
      { data: [180, null, 150], label: '1st quartile' },
      { data: [320, null, 290], label: 'Median' },
      { data: [900, null, 700], label: '3rd quartile' },
      { data: [4200, null, 3100], label: 'Maximum' },
    ]);
  });

  it('puts the cumulative price on the right axis, a day without price adding 0', () => {
    const { chart } = getTokensChart(STATS_SAMPLE);

    expect(chart).toMatchObject({ rightAxis: { title: 'Price ($)', unit: 'dollar' }, yScale: 'logarithmic' });
    expect(chart.type === 'line' && chart.datasets.map((series) => series.data)).toStrictEqual([
      [1200, 1200, 2100],
      [800, 800, 1200],
      [150, 150, 750],
      [14, 14, 24],
      [0.0125, 0.0125, 0.02],
    ]);
    expect(chart.type === 'line' && chart.datasets.at(-1)?.rightAxis).toBe(true);
  });

  it('describes a lone series in its caption', () => {
    expect(getActivityYearChart(STATS_SAMPLE)).toStrictEqual({
      caption: 'Conversations with at least one message that day',
      chart: {
        datasets: [{ data: [6, 6, 15], label: 'Conversations with at least one message that day' }],
        labels: LABELS,
        type: 'line',
        yCounts: true,
      },
      title: 'Activity (cumulative) over the last year',
    });
  });

  it('keeps the average of the day before on a day without conversation', () => {
    const { chart } = getAverageLengthChart(STATS_SAMPLE);

    expect(chart.type === 'line' && chart.datasets[0]?.data).toStrictEqual([3.5, 3.5, 5]);
    // an average keeps its decimal ticks
    expect(chart).not.toHaveProperty('yCounts');
  });
});

describe('getMultipleLineCharts', () => {
  it('gives the cumulative origins, questionIds and responseIds, largest first', () => {
    const [origins, questions, responses] = getMultipleLineCharts(STATS_SAMPLE);

    expect(origins?.chart).toStrictEqual({
      datasets: [
        { data: [3, 3, 7], label: 'linkedin' },
        { data: [2, 2, 2], label: 'Unspecified' },
        { data: [0, 0, 1], label: 'github' },
      ],
      labels: LABELS,
      type: 'line',
      yCounts: true,
    });
    expect(questions?.title).toBe('QuestionIds (cumulative) per day over the last 3 months');
    expect(responses?.chart.type === 'line' && responses.chart.datasets.map((series) => series.label)).toStrictEqual([
      'R_LLM',
      'R_GREETING',
    ]);
  });

  it('hides the smallest series past the visible ones, and says so', () => {
    const ids = Object.fromEntries(Array.from({ length: 30 }, (_, index) => [`Q_${index}`, 30 - index]));
    const [, questions] = getMultipleLineCharts({
      ...STATS_SAMPLE,
      nbQuestionIdPerDayEvolution: [{ date: '2026-11-01', ids }],
    });
    const datasets = questions?.chart.type === 'line' ? questions.chart.datasets : [];

    expect(datasets.filter((series) => !series.hidden)).toHaveLength(VISIBLE_SERIES);
    expect(datasets.slice(VISIBLE_SERIES).every((series) => series.hidden)).toBe(true);
    expect(questions?.caption).toBe(
      'The 8 largest of 30 series are shown: click a legend item to show or hide a series.',
    );
  });

  it('gives no line for a new database', () => {
    expect(
      getMultipleLineCharts(STATS_EMPTY).map(({ chart }) => chart.type === 'line' && chart.datasets),
    ).toStrictEqual([[], [], []]);
  });
});
