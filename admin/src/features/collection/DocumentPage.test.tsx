import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getDescriptor } from 'src/collections';
import { AdminApiError, adminFetch } from 'src/services/api';
import Theme from 'src/ui/Theme';

import DocumentPage from './DocumentPage';

vi.mock('src/services/api', { spy: true });

describe('DocumentPage', () => {
  it('should keep the query of its list for the way back', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ _id: '64b7f0', value: '10.0.0.1' });

    render(
      <Theme>
        <DocumentPage descriptor={getDescriptor('bans')} id="64b7f0" listQuery={new URLSearchParams('page=2')} />
      </Theme>,
    );

    expect((await screen.findByRole('link', { name: 'Edit' })).getAttribute('href')).toBe('#/bans/64b7f0/edit?page=2');
    expect(screen.getByRole('link', { name: '← Bans' }).getAttribute('href')).toBe('#/bans?page=2');
  });

  it('should not offer to try again when the document does not exist', async () => {
    vi.mocked(adminFetch).mockRejectedValue(new AdminApiError(404, 'Not found'));

    render(
      <Theme>
        <DocumentPage descriptor={getDescriptor('bans')} id="64b7f0" listQuery={undefined} />
      </Theme>,
    );

    expect(await screen.findByRole('alert', { name: 'This document does not exist' })).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
