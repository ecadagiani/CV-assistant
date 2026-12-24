import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Theme from 'src/ui/Theme';

import Filters from '.';

describe('Filters', () => {
  it('should apply the filled filters', () => {
    const onApply = vi.fn();
    render(
      <Theme>
        <Filters
          filters={{ active: 'boolean', createdAt: 'date', user: 'id', value: 'text' }}
          onApply={onApply}
          query={new URLSearchParams('page=3&sortBy=value')}
        />
      </Theme>,
    );

    fireEvent.change(screen.getByLabelText('value'), { target: { value: '1.2.3.4' } });
    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    fireEvent.change(screen.getByLabelText('createdAt from'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('createdAt to'), { target: { value: '2026-11-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(onApply).toHaveBeenCalledExactlyOnceWith(
      new URLSearchParams(
        'sortBy=value&filters.value=1.2.3.4&filters.active=false&filters.createdAt.from=2026-11-01&filters.createdAt.to=2026-11-30',
      ),
    );
  });

  it('should start from the filters of the list', () => {
    render(
      <Theme>
        <Filters filters={{ value: 'text' }} onApply={vi.fn()} query={new URLSearchParams('filters.value=1.2.3.4')} />
      </Theme>,
    );

    expect(screen.getByLabelText<HTMLInputElement>('value').value).toBe('1.2.3.4');
  });

  it('should take every filter out when the visitor clears them', () => {
    const onApply = vi.fn();
    render(
      <Theme>
        <Filters
          filters={{ active: 'boolean', value: 'text' }}
          onApply={onApply}
          query={new URLSearchParams('sortBy=value&filters.value=1.2.3.4&filters.active=true')}
        />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(onApply).toHaveBeenCalledExactlyOnceWith(new URLSearchParams('sortBy=value'));
  });

  it('should show the label of a filter, or its path when it has none', () => {
    render(
      <Theme>
        <Filters
          filters={{ key: 'text', value: 'text' }}
          labels={{ key: 'Key of the setting' }}
          onApply={vi.fn()}
          query={new URLSearchParams()}
        />
      </Theme>,
    );

    expect(screen.getAllByRole('textbox')).toStrictEqual([
      screen.getByLabelText('Key of the setting'),
      screen.getByLabelText('value'),
    ]);
  });

  it('should offer the labels of the values of a filter, or the value that has none', () => {
    render(
      <Theme>
        <Filters
          filters={{ type: { enum: ['COUNTRY', 'IP', 'IP_REGEX'] } }}
          onApply={vi.fn()}
          optionLabels={{ type: { COUNTRY: 'Country', IP: 'IP address' } }}
          query={new URLSearchParams()}
        />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'type' }));

    expect(screen.getByRole('listbox').textContent).toBe('CountryIP addressIP_REGEX');
  });

  it('should not refuse an id while the visitor types it', () => {
    render(
      <Theme>
        <Filters filters={{ user: 'id' }} onApply={vi.fn()} query={new URLSearchParams()} />
      </Theme>,
    );

    fireEvent.change(screen.getByLabelText('user'), { target: { value: '64b7' } });

    expect(screen.queryByText('An id has 24 hexadecimal characters')).toBeNull();
  });

  it('should refuse an id that MongoDB cannot read', () => {
    const onApply = vi.fn();
    render(
      <Theme>
        <Filters filters={{ user: 'id' }} onApply={onApply} query={new URLSearchParams()} />
      </Theme>,
    );

    fireEvent.change(screen.getByLabelText('user'), { target: { value: 'not-an-id' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(screen.getByText('An id has 24 hexadecimal characters')).toBeDefined();
    expect(onApply).not.toHaveBeenCalled();
  });
});
