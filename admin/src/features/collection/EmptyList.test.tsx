import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Theme from 'src/ui/Theme';

import EmptyList from './EmptyList';

describe('EmptyList', () => {
  it('should lead to the last page when the current one is past it', () => {
    render(
      <Theme>
        <EmptyList collection="bans" label="bans" query={new URLSearchParams('page=99&perPage=10')} total={45} />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Go to the last page' }));

    expect(window.location.hash).toBe('#/bans?page=5&perPage=10');
  });

  it('should clear only the filters when no document matches them', () => {
    render(
      <Theme>
        <EmptyList
          collection="bans"
          label="bans"
          query={new URLSearchParams('filters.type=IP&sortBy=value')}
          total={0}
        />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(window.location.hash).toBe('#/bans?sortBy=value');
  });

  it('should say that the collection has no document yet', () => {
    render(<EmptyList collection="bans" label="bans" query={new URLSearchParams()} total={0} />);

    expect(screen.getByText('No bans yet.')).toBeDefined();
  });
});
