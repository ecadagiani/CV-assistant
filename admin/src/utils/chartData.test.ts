import { describe, expect, it } from 'vitest';

import { isChartEmpty } from './chartData';

describe('isChartEmpty', () => {
  it('should be true when there is no line', () => {
    expect(isChartEmpty({ labels: ['2026-11-01'], lines: [], title: 'Users', type: 'line' })).toBe(true);
  });

  it.each([
    { isEmpty: true, values: [] },
    { isEmpty: true, values: [null, null] },
    { isEmpty: false, values: [null, 0] },
  ])('should be $isEmpty when a line holds $values', ({ isEmpty, values }) => {
    const chart = { labels: ['2026-11-01', '2026-11-02'], lines: [{ label: 'Users', values }], title: 'Users' };

    expect(isChartEmpty({ ...chart, type: 'line' })).toBe(isEmpty);
  });

  it.each([
    { isEmpty: true, values: [] },
    { isEmpty: true, values: [0, 0] },
    { isEmpty: false, values: [0, 3] },
  ])('should be $isEmpty when the slices of a pie are $values', ({ isEmpty, values }) => {
    expect(isChartEmpty({ labels: ['FR', 'US'], title: 'Countries', type: 'pie', values })).toBe(isEmpty);
  });
});
