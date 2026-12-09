import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { AdminFilterType } from '@cv-assistant/contract/admin.ts';

import { routeHref } from 'src/hooks/useRoute';

import { renderWithTheme } from '../../../test/renderWithTheme.tsx';
import Filters from './index.tsx';

const FILTERS: Record<string, AdminFilterType> = {
  active: 'boolean',
  createdAt: 'date',
  type: { enum: ['COUNTRY', 'IP', 'IP_REGEX'] },
  user: 'id',
  value: 'text',
};

/** The hash of the bans list that a submit of the filters leads to. */
function renderFilters(search: string) {
  const onApply = vi.fn<(query: URLSearchParams) => void>();
  renderWithTheme(<Filters filters={FILTERS} onApply={onApply} query={new URLSearchParams(search)} />);
  const hash = () => {
    const query = onApply.mock.lastCall?.[0];
    return query && routeHref({ page: 'list', query, resource: 'bans' });
  };
  return { hash, onApply };
}

describe('Filters', () => {
  it('puts each filled filter in the hash, back on page 1, keeping the sort', () => {
    const { hash } = renderFilters('page=3&sortBy=createdAt&direction=asc');

    fireEvent.change(screen.getByLabelText('value'), { target: { value: '1.2.3.4' } });
    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    fireEvent.change(screen.getByLabelText('createdAt from'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('createdAt to'), { target: { value: '2026-11-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(hash()).toBe(
      '#/bans?sortBy=createdAt&direction=asc&filters.value=1.2.3.4&filters.active=false' +
        '&filters.createdAt.from=2026-11-01&filters.createdAt.to=2026-11-30',
    );
  });

  it('starts from the filters of the hash, and clears them all', () => {
    const { hash } = renderFilters('filters.value=abc&filters.active=true');

    expect(screen.getByLabelText<HTMLInputElement>('value').value).toBe('abc');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(hash()).toBe('#/bans');
  });

  it('labels each filter, and shows its path when it has no label', () => {
    renderWithTheme(
      <Filters
        filters={FILTERS}
        labels={{ createdAt: 'Created at' }}
        onApply={vi.fn()}
        query={new URLSearchParams()}
      />,
    );

    expect(screen.getByLabelText('Created at from')).toBeDefined();
    expect(screen.getByLabelText('value')).toBeDefined();
  });

  it('refuses an id that is not a MongoDB id', () => {
    const { onApply } = renderFilters('');

    fireEvent.change(screen.getByLabelText('user'), { target: { value: 'not-an-id' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByText('An id has 24 hexadecimal characters')).toBeDefined();
  });
});
