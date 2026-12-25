import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getDescriptor } from 'src/collections';
import { adminFetch } from 'src/services/api';
import Theme from 'src/ui/Theme';

import DocumentEdit from './DocumentEdit';

vi.mock('src/services/api', { spy: true });

describe('DocumentEdit', () => {
  it('should refuse a read-only collection', () => {
    vi.mocked(adminFetch).mockResolvedValue({ _id: '64b7f0' });

    render(
      <Theme>
        <DocumentEdit descriptor={getDescriptor('users')} id="64b7f0" listQuery={undefined} />
      </Theme>,
    );

    expect(screen.getByRole('alert').textContent).toBe('This collection cannot be edited.');
  });
});
