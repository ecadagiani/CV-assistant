import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { LineChartData } from 'src/utils/chartData';

import type * as Config from './config.ts';

import { renderWithTheme } from '../../../test/renderWithTheme.tsx';
import Chart from './index.tsx';

const instances = vi.hoisted(() => [] as { destroyed: boolean; hidden: number[] }[]);

// jsdom has no canvas: a fake chart.js records what the component asks of it
vi.mock('./config.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof Config>()),
  ChartJs: class {
    record = { destroyed: false, hidden: [] as number[] };
    constructor() {
      instances.push(this.record);
    }
    destroy() {
      this.record.destroyed = true;
    }
    setDatasetVisibility(index: number, visible: boolean) {
      if (!visible) this.record.hidden.push(index);
    }
    toggleDataVisibility = vi.fn();
    update = vi.fn();
  },
}));

const LINES: LineChartData = {
  datasets: [
    { data: [1, 2], label: 'a' },
    { data: [3, 4], hidden: true, label: 'b' },
  ],
  labels: ['2026-11-01', '2026-11-02'],
  type: 'line',
};

describe('Chart', () => {
  it('starts with the hidden series off, and toggles a series from its legend button', () => {
    instances.length = 0;
    renderWithTheme(<Chart chart={LINES} empty="Nothing" label="Lines" />);

    expect(screen.getByRole('button', { name: 'b' }).getAttribute('aria-pressed')).toBe('false');
    expect(instances.at(-1)?.hidden).toStrictEqual([1]);

    fireEvent.click(screen.getByRole('button', { name: 'a' }));

    expect(screen.getByRole('button', { name: 'a' }).getAttribute('aria-pressed')).toBe('false');
    expect(instances.at(-1)?.hidden).toStrictEqual([1, 0]);
    expect(instances.slice(0, -1).every((instance) => instance.destroyed)).toBe(true);
  });

  it('starts over from the hidden series of new data', () => {
    const { rerender } = renderWithTheme(<Chart chart={LINES} empty="Nothing" label="Lines" />);
    fireEvent.click(screen.getByRole('button', { name: 'b' }));

    expect(screen.getByRole('button', { name: 'b' }).getAttribute('aria-pressed')).toBe('true');

    rerender(<Chart chart={{ ...LINES }} empty="Nothing" label="Lines" />);

    expect(screen.getByRole('button', { name: 'b' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('shows the empty state and no canvas when there is nothing to draw', () => {
    renderWithTheme(<Chart chart={{ data: [0], labels: ['a'], type: 'pie' }} empty="Nothing yet" label="Pie" />);

    expect(screen.getByText('Nothing yet')).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows no legend for a lone series', () => {
    renderWithTheme(<Chart chart={{ ...LINES, datasets: [{ data: [1, 2], label: 'a' }] }} empty="" label="One" />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
