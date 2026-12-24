import { describe, expect, it } from 'vitest';

import { pieChart } from './pieChart';

describe('pieChart', () => {
  it('should start with the largest slice', () => {
    const pie = pieChart('Countries', [
      { count: 2, label: 'US' },
      { count: 5, label: 'FR' },
    ]);

    expect(pie).toStrictEqual({ labels: ['FR', 'US'], title: 'Countries', type: 'pie', values: [5, 2] });
  });

  it('should add up the smallest slices when there are more than 8', () => {
    const pie = pieChart('Countries', [
      { count: 90, label: 'A' },
      { count: 80, label: 'B' },
      { count: 70, label: 'C' },
      { count: 60, label: 'D' },
      { count: 50, label: 'E' },
      { count: 40, label: 'F' },
      { count: 30, label: 'G' },
      { count: 20, label: 'H' },
      { count: 1, label: 'I' },
    ]);

    expect(pie).toStrictEqual({
      labels: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'Other'],
      lastIsOther: true,
      title: 'Countries',
      type: 'pie',
      values: [90, 80, 70, 60, 50, 40, 30, 21],
    });
  });

  it('should keep every slice when there are 8', () => {
    const pie = pieChart('Countries', [
      { count: 80, label: 'A' },
      { count: 70, label: 'B' },
      { count: 60, label: 'C' },
      { count: 50, label: 'D' },
      { count: 40, label: 'E' },
      { count: 30, label: 'F' },
      { count: 20, label: 'G' },
      { count: 10, label: 'H' },
    ]);

    expect(pie.labels).toStrictEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  });
});
