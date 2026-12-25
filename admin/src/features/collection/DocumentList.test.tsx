import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getDescriptor } from 'src/collections';
import { MetaContext } from 'src/hooks/useMeta';
import { AdminApiError, adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import Theme from 'src/ui/Theme';

import { SAMPLE_META } from '../../../test/sampleMeta';
import DocumentList from './DocumentList';

vi.mock('src/services/api', { spy: true });

describe('DocumentList', () => {
  it('should count the filters of the list on their button', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ items: [], total: 0 });

    render(
      <Theme>
        <MetaContext value={SAMPLE_META}>
          <DocumentList descriptor={getDescriptor('bans')} query={new URLSearchParams('filters.value=10.0.0.1')} />
        </MetaContext>
      </Theme>,
    );

    expect(await screen.findByRole('button', { name: 'Filters (1)' })).toBeDefined();
  });

  it('should close the form of the filters once they are applied', () => {
    vi.mocked(adminFetch).mockResolvedValue({ items: [], total: 0 });
    render(
      <Theme>
        <MetaContext value={SAMPLE_META}>
          <DocumentList descriptor={getDescriptor('bans')} query={new URLSearchParams('page=2')} />
        </MetaContext>
      </Theme>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.change(screen.getByLabelText('Value'), { target: { value: '10.0.0.1' } });

    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(window.location.hash).toBe('#/bans?filters.value=10.0.0.1');
    expect(screen.queryByRole('button', { name: 'Apply filters' })).toBeNull();
  });

  it('should show nothing but the error when the list cannot load', async () => {
    vi.mocked(adminFetch).mockRejectedValue(new AdminApiError(500, 'The query failed'));

    render(
      <Theme>
        <MetaContext value={SAMPLE_META}>
          <DocumentList descriptor={getDescriptor('bans')} query={new URLSearchParams('page=3')} />
        </MetaContext>
      </Theme>,
    );

    expect((await screen.findByRole('alert', { name: 'The list cannot load' })).textContent).toContain(
      'The query failed',
    );
    expect(screen.queryByText(/^Page 3/)).toBeNull();
    expect(screen.queryByText('No bans yet.')).toBeNull();
  });

  it('should leave out the rows selected on another page', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ items: [{ _id: '64b7f0', value: '10.0.0.1' }], total: 45 });
    const { rerender } = render(
      <Theme>
        <MetaContext value={SAMPLE_META}>
          <DocumentList descriptor={getDescriptor('bans')} query={new URLSearchParams()} />
        </MetaContext>
      </Theme>,
    );
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Select 64b7f0' }));
    expect(screen.getByRole('button', { name: 'Delete selection (1)' })).toBeDefined();

    rerender(
      <Theme>
        <MetaContext value={SAMPLE_META}>
          <DocumentList descriptor={getDescriptor('bans')} query={new URLSearchParams('page=2')} />
        </MetaContext>
      </Theme>,
    );

    expect(screen.getByRole('button', { name: 'Delete selection' })).toHaveProperty('disabled', true);
  });

  it('should say that an action started once it is confirmed', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ items: [], total: 0 });
    render(
      <Theme>
        <MetaContext value={SAMPLE_META}>
          <DocumentList descriptor={getDescriptor('knowledges')} query={new URLSearchParams()} />
        </MetaContext>
      </Theme>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reindex' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reindex' });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Reindex' }));

    expect(await screen.findByText('Reindex: started.')).toBeDefined();
    expect(adminFetch).toHaveBeenLastCalledWith('/knowledges/reindex', noContentSchema, { method: 'POST' });
  });
});
