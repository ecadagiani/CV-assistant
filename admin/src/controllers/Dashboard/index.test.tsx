import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '../../../test/renderWithTheme.tsx';
import { STATS_EMPTY, STATS_SAMPLE } from '../../../test/statsSample.ts';
import Dashboard from './index.tsx';

// jsdom has no canvas: the chart shows its name and whether it has data
vi.mock('src/components/Chart', () => ({
  default: ({ empty, label }: { empty: string; label: string }) => <p>{`${label}: ${empty}`}</p>,
}));

/** A fetch whose GET /api/admin/stats answers each call with the next of these answers. */
function stats(...answers: [number, unknown][]) {
  const fetch = vi.fn(() => {
    const [status, body] = answers.shift() ?? [500, { error: 'No more answers' }];
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Dashboard', () => {
  it('shows the figures linked to their collection, then every chart', async () => {
    const fetch = stats([200, STATS_SAMPLE]);
    renderWithTheme(<Dashboard />);

    expect(screen.getByRole('status', { name: 'Loading the statistics' })).toBeDefined();
    expect((await screen.findByRole('link', { name: /Number of conversations/ })).getAttribute('href')).toBe(
      '#/conversations',
    );
    expect(screen.getByText('1,234')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Message compute time over the last month' })).toBeDefined();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(14);
    expect(fetch).toHaveBeenCalledWith('/api/admin/stats', expect.anything());
  });

  it('accepts the nulls of a day without durations and of a limit setting that is not a number', async () => {
    stats([200, { ...STATS_SAMPLE, nbLlmLargeGenerationRemaining: null }]);
    renderWithTheme(<Dashboard />);

    expect(await screen.findByRole('link', { name: /Number of conversations/ })).toBeDefined();
    expect(screen.getByText('—')).toBeDefined();
    expect(screen.queryByText('The statistics cannot load')).toBeNull();
  });

  it('says that a new database has no conversation yet', async () => {
    stats([200, STATS_EMPTY]);
    renderWithTheme(<Dashboard />);

    expect(await screen.findByText('No conversation yet')).toBeDefined();
  });

  it('shows the error, then the statistics once tried again', async () => {
    stats([500, { error: 'The stats query failed' }], [200, STATS_SAMPLE]);
    renderWithTheme(<Dashboard />);

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByText('The statistics cannot load')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('1,234')).toBeDefined();
  });

  it('refuses an answer that is not the stats', async () => {
    stats([200, { nbUsers: 'many' }]);
    renderWithTheme(<Dashboard />);

    expect(await screen.findByText('The statistics cannot load')).toBeDefined();
  });
});
