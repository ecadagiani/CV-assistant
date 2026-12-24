import { describe, expect, it } from 'vitest';

import { idChart } from './idChart';

describe('idChart', () => {
  it('should draw a line per id, the most counted first', () => {
    const chart = idChart('Origins', [
      { date: '2026-11-01', ids: { github: 1, linkedin: 2 } },
      { date: '2026-11-02' },
      { date: '2026-11-03', ids: { github: 3, search: 1 } },
    ]);

    expect(chart).toStrictEqual({
      caption: 'Click a legend item to show or hide a series.',
      labels: ['2026-11-01', '2026-11-02', '2026-11-03'],
      leftAxis: { wholeNumbers: true },
      lines: [
        { hidden: false, label: 'github', values: [1, 1, 4] },
        { hidden: false, label: 'linkedin', values: [2, 2, 2] },
        { hidden: false, label: 'search', values: [0, 0, 1] },
      ],
      title: 'Origins',
      type: 'line',
    });
  });

  it('should start with the id that came first when two have the same count', () => {
    const chart = idChart('Origins', [
      { date: '2026-11-01', ids: { search: 1 } },
      { date: '2026-11-02', ids: { github: 1 } },
    ]);

    expect(chart.lines.map((line) => line.label)).toStrictEqual(['search', 'github']);
  });

  it('should hide the smallest ids when there are more than 8', () => {
    const chart = idChart('Questions', [
      { date: '2026-11-01', ids: { a: 9, b: 8, c: 7, d: 6, e: 5, f: 4, g: 3, h: 2, i: 1 } },
    ]);

    expect(chart.lines.filter((line) => line.hidden).map((line) => line.label)).toStrictEqual(['i']);
    expect(chart.caption).toBe('The 8 largest of 9 series are shown: click a legend item to show or hide a series.');
  });
});
