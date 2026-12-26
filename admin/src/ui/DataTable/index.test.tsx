import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Theme from 'src/ui/Theme';

import DataTable from '.';

const COLUMNS = [{ label: 'Value', value: (ban: { value: string }) => ban.value }];
const BANS = [
  { _id: 'ban-1', value: '10.0.0.1' },
  { _id: 'ban-2', value: '10.0.0.2' },
];

describe('DataTable', () => {
  it('should add a row to the selection when it is checked', () => {
    const onChange = vi.fn();
    render(
      <Theme>
        <DataTable columns={COLUMNS} empty="" rows={BANS} selection={{ onChange, selected: new Set(['ban-1']) }} />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select ban-2' }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(new Set(['ban-1', 'ban-2']));
  });

  it('should select every row when only some are selected', () => {
    const onChange = vi.fn();
    render(
      <Theme>
        <DataTable columns={COLUMNS} empty="" rows={BANS} selection={{ onChange, selected: new Set(['ban-1']) }} />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select every row of the page' }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(new Set(['ban-1', 'ban-2']));
  });

  it('should select no row when they were all selected', () => {
    const onChange = vi.fn();
    render(
      <Theme>
        <DataTable
          columns={COLUMNS}
          empty=""
          rows={BANS}
          selection={{ onChange, selected: new Set(['ban-1', 'ban-2']) }}
        />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select every row of the page' }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(new Set());
  });

  it('should not offer other pages when there is a single one', () => {
    render(
      <Theme>
        <DataTable columns={COLUMNS} empty="" pagination={{ onChange: vi.fn(), page: 1, pageCount: 1 }} rows={BANS} />
      </Theme>,
    );

    expect(screen.queryByText('Page 1 of 1')).toBeNull();
  });

  it('should show the empty text once a list without rows is loaded', () => {
    render(
      <Theme>
        <DataTable columns={COLUMNS} empty="No bans yet." rows={[]} />
      </Theme>,
    );

    expect(screen.getByRole('cell', { name: 'No bans yet.' })).toBeDefined();
  });

  it('should not say that a list is empty while it loads', () => {
    render(
      <Theme>
        <DataTable columns={COLUMNS} empty="No bans yet." isLoading rows={[]} />
      </Theme>,
    );

    expect(screen.queryByText('No bans yet.')).toBeNull();
  });
});
