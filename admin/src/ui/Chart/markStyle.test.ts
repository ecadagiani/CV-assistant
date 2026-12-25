import { describe, expect, it } from 'vitest';

import { markStyle } from './markStyle';

const LABELS = ['2026-11-01'];

describe('markStyle', () => {
  it('should give the ninth line the color of the first one, with a dash', () => {
    const lines = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((label) => ({ label, values: [1] }));
    const chart = { labels: LABELS, lines, title: 'Ids', type: 'line' } as const;

    const styles = [markStyle(chart, 0), markStyle(chart, 8)];

    expect(styles).toStrictEqual([
      { color: '#257de0', dash: [] },
      { color: '#257de0', dash: [6, 4] },
    ]);
  });

  it('should dash a line of the right axis', () => {
    const lines = [{ axis: 'right', label: 'Price', values: [1] }] as const;

    const style = markStyle({ labels: LABELS, lines, title: 'Price', type: 'line' }, 0);

    expect(style).toStrictEqual({ color: '#257de0', dash: [6, 4] }); // the color of any first line
  });

  it.each([
    [0, '#84b9f3'],
    [4, '#0e3d7e'],
  ])('should give the ordered line %d the color %s, from light to dark', (index, color) => {
    const style = markStyle({ labels: LABELS, lines: [], ordered: true, title: 'Quartiles', type: 'line' }, index);

    expect(style).toStrictEqual({ color, dash: [] });
  });

  it('should color the last slice when the pie keeps every slice', () => {
    const style = markStyle({ labels: ['FR', 'US'], title: 'Countries', type: 'pie', values: [3, 1] }, 1);

    expect(style).toStrictEqual({ color: '#f47230', dash: [] });
  });

  it('should have no color for the slice that adds up the smallest ones', () => {
    const style = markStyle(
      { labels: ['FR', 'Other'], lastIsOther: true, title: 'Countries', type: 'pie', values: [3, 1] },
      1,
    );

    expect(style).toStrictEqual({ color: '#a3a3a3', dash: [] });
  });
});
