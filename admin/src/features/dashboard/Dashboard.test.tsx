import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { adminFetch } from 'src/services/api';
import Theme from 'src/ui/Theme';

import { STATS_EMPTY } from '../../../test/statsSample';
import Dashboard from './Dashboard';

vi.mock('src/services/api', { spy: true });

describe('Dashboard', () => {
  it('should show the new figures when the visitor refreshes them', async () => {
    vi.mocked(adminFetch)
      .mockResolvedValueOnce({ ...STATS_EMPTY, userCount: 12 })
      .mockResolvedValueOnce({ ...STATS_EMPTY, userCount: 13 });
    render(
      <Theme>
        <Dashboard />
      </Theme>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Refresh' }));

    expect(await screen.findByRole('link', { name: '13 Number of users' })).toBeDefined();
  });
});
