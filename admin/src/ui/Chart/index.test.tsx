import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { LineChartData } from 'src/utils/chartData';

import Theme from 'src/ui/Theme';

import Chart from '.';
import Plot from './Plot';

// jsdom has no canvas: the browser tests check the drawing
vi.mock('./Plot', () => ({ default: vi.fn(() => null) }));

const CHART: LineChartData = {
  labels: ['2026-11-01', '2026-11-02'],
  lines: [
    { label: 'Large', values: [4, 2] },
    { hidden: true, label: 'Slim', values: [1, 5] },
  ],
  title: 'LLM answers',
  type: 'line',
};

describe('Chart', () => {
  it('should leave out a line that starts hidden', () => {
    render(
      <Theme>
        <Chart chart={CHART} empty="Nothing yet" />
      </Theme>,
    );

    expect(vi.mocked(Plot).mock.lastCall?.[0].hidden).toStrictEqual(new Set([1]));
    expect(screen.getByRole('button', { name: 'Slim', pressed: false })).toBeDefined();
  });

  it('should hide a line when its legend is clicked', () => {
    render(
      <Theme>
        <Chart chart={CHART} empty="Nothing yet" />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Large' }));

    expect(vi.mocked(Plot).mock.lastCall?.[0].hidden).toStrictEqual(new Set([0, 1]));
    expect(screen.getByRole('button', { name: 'Large', pressed: false })).toBeDefined();
  });

  it('should hide the line again when new data arrive', () => {
    const { rerender } = render(
      <Theme>
        <Chart chart={CHART} empty="Nothing yet" />
      </Theme>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Slim' }));

    rerender(
      <Theme>
        <Chart chart={{ ...CHART }} empty="Nothing yet" />
      </Theme>,
    );

    expect(screen.getByRole('button', { name: 'Slim', pressed: false })).toBeDefined();
  });

  it('should show the empty text when there is nothing to draw', () => {
    render(
      <Theme>
        <Chart chart={{ labels: ['FR'], title: 'Countries', type: 'pie', values: [0] }} empty="Nothing yet" />
      </Theme>,
    );

    expect(screen.getByText('Nothing yet')).toBeDefined();
    expect(Plot).not.toHaveBeenCalled();
  });

  it('should have no legend when it has a single line', () => {
    render(
      <Theme>
        <Chart chart={{ ...CHART, lines: [{ label: 'Large', values: [4, 2] }] }} empty="Nothing yet" />
      </Theme>,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });
});
