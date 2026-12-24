import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import QueryView from './QueryView';
import Theme from './Theme';

const FAILURE = { fields: {}, message: 'The query failed', name: 'AdminApiError', retryAfter: undefined, status: 500 };

describe('QueryView', () => {
  it('should show a spinner until the first answer', () => {
    const query = { data: undefined, error: undefined, isLoading: true, reload: vi.fn() };

    render(
      <Theme>
        <QueryView errorTitle="No bans" loadingLabel="Loading the bans" query={query}>
          {() => 'The bans'}
        </QueryView>
      </Theme>,
    );

    expect(screen.getByRole('status', { name: 'Loading the bans' })).toBeDefined();
  });

  it('should keep the data while they load again', () => {
    const query = { data: '3 bans', error: undefined, isLoading: true, reload: vi.fn() };

    render(
      <Theme>
        <QueryView errorTitle="No bans" query={query}>
          {(data) => <p>{data}</p>}
        </QueryView>
      </Theme>,
    );

    expect(screen.getByText('3 bans')).toBeDefined();
  });

  it('should say why the data cannot load', () => {
    const query = { data: undefined, error: FAILURE, isLoading: false, reload: vi.fn() };

    render(
      <Theme>
        <QueryView errorTitle="The bans cannot load" query={query}>
          {() => 'The bans'}
        </QueryView>
      </Theme>,
    );

    expect(screen.getByRole('alert', { name: 'The bans cannot load' }).textContent).toContain('The query failed');
  });

  it('should load the data again when the visitor tries again', () => {
    const query = { data: undefined, error: FAILURE, isLoading: false, reload: vi.fn() };
    render(
      <Theme>
        <QueryView errorTitle="The bans cannot load" query={query}>
          {() => 'The bans'}
        </QueryView>
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(query.reload).toHaveBeenCalledOnce();
  });

  it('should show the spinner again during a new try', () => {
    const query = { data: undefined, error: FAILURE, isLoading: true, reload: vi.fn() };

    render(
      <Theme>
        <QueryView errorTitle="The bans cannot load" query={query}>
          {() => 'The bans'}
        </QueryView>
      </Theme>,
    );

    expect(screen.getByRole('status', { name: 'Loading' })).toBeDefined();
  });
});
