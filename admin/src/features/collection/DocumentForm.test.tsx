import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { FormField } from 'src/collections/descriptor';

import { AdminApiError, adminFetch } from 'src/services/api';
import Theme from 'src/ui/Theme';

import DocumentForm from './DocumentForm';

vi.mock('src/services/api', { spy: true });

const FIELDS: FormField[] = [
  { input: 'text', label: 'Value', name: 'value', required: true },
  { input: 'textarea', label: 'Reason', name: 'reason', required: true },
];

describe('DocumentForm', () => {
  it('should ask for the empty required fields before it calls the API', () => {
    render(
      <Theme>
        <DocumentForm cancelHref="#/bans" collection="bans" fields={FIELDS} onSaved={vi.fn()} />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(screen.getAllByText('Required')).toHaveLength(2);
    expect(adminFetch).not.toHaveBeenCalled();
  });

  it('should drop only the error of the field that changes', () => {
    render(
      <Theme>
        <DocumentForm cancelHref="#/bans" collection="bans" fields={FIELDS} onSaved={vi.fn()} />
      </Theme>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    fireEvent.change(screen.getByRole('textbox', { name: /^Value/ }), { target: { value: '10.0.0.2' } });

    expect(screen.getAllByText('Required')).toHaveLength(1);
    expect(screen.getByRole('textbox', { description: 'Required', name: /^Reason/ })).toBeDefined();
  });

  it('should give the id of the document once it is created', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ _id: '64b7f9' });
    const onSaved = vi.fn();
    render(
      <Theme>
        <DocumentForm cancelHref="#/bans" collection="bans" fields={FIELDS} onSaved={onSaved} />
      </Theme>,
    );
    fireEvent.change(screen.getByRole('textbox', { name: /^Value/ }), { target: { value: '10.0.0.9' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^Reason/ }), { target: { value: 'Spam' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledExactlyOnceWith('64b7f9');
    });
  });

  it('should show under a field why the API refused it', async () => {
    const stored = { drafts: { reason: 'Spam', value: '10.0.0.1' }, id: '64b7f0' };
    vi.mocked(adminFetch).mockRejectedValue(
      new AdminApiError(400, 'Validation failed', { fields: { value: 'Already banned' } }),
    );
    render(
      <Theme>
        <DocumentForm cancelHref="#/bans" collection="bans" fields={FIELDS} onSaved={vi.fn()} stored={stored} />
      </Theme>,
    );
    fireEvent.change(screen.getByRole('textbox', { name: /^Value/ }), { target: { value: '10.0.0.2' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('textbox', { description: 'Already banned', name: /^Value/ })).toBeDefined();
    expect(screen.getByRole('alert', { name: 'Not saved' }).textContent).toContain('Validation failed');
  });
});
