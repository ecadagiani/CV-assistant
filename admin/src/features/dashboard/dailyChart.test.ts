import { describe, expect, it } from 'vitest';

import { dailyChart } from './dailyChart';

const DAYS = [{ count: 2, date: '2026-11-01' }, { date: '2026-11-02' }, { count: 3, date: '2026-11-03' }];

describe('dailyChart', () => {
  it('should break the line on a day without a value', () => {
    const chart = dailyChart({ days: DAYS, lines: [{ label: 'Users', read: (day) => day.count }], title: 'New users' });

    expect(chart).toStrictEqual({
      caption: 'Users',
      labels: ['2026-11-01', '2026-11-02', '2026-11-03'],
      lines: [{ label: 'Users', values: [2, null, 3] }],
      title: 'New users',
      type: 'line',
    });
  });

  it('should add each day to the ones before when it is cumulative', () => {
    const chart = dailyChart({
      cumulative: true,
      days: DAYS,
      lines: [{ label: 'Users', read: (day) => day.count }],
      title: 'New users',
    });

    expect(chart.lines).toStrictEqual([{ label: 'Users', values: [2, 2, 5] }]);
  });

  it('should have no caption when it has several lines, which the legend names', () => {
    const chart = dailyChart({
      days: DAYS,
      lines: [
        { label: 'Users', read: (day) => day.count },
        { label: 'Visits', read: () => 1 },
      ],
      title: 'New users',
    });

    expect(chart.caption).toBeUndefined();
  });
});
