import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getDescriptor } from 'src/resources';
import { adminFetch } from 'src/services/api';
import Theme from 'src/ui/Theme';

import ResourceEdit from './ResourceEdit';

vi.mock('src/services/api', { spy: true });

describe('ResourceEdit', () => {
  it('should refuse a read-only collection', () => {
    vi.mocked(adminFetch).mockResolvedValue({ _id: '64b7f0' });

    render(
      <Theme>
        <ResourceEdit descriptor={getDescriptor('users')} id="64b7f0" listQuery={undefined} />
      </Theme>,
    );

    expect(screen.getByRole('alert').textContent).toBe('This collection cannot be edited.');
  });
});
