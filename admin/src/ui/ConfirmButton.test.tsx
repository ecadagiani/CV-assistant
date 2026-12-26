import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ConfirmButton from './ConfirmButton';
import Theme from './Theme';

describe('ConfirmButton', () => {
  it('should not run the action before it is confirmed', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <Theme>
        <ConfirmButton confirmLabel="Delete 3" label="Delete selection" onConfirm={onConfirm} warning="Are you sure?" />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete selection' }));

    expect(await screen.findByText('Are you sure?')).toBeDefined();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('should close the dialog once the action is done', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <Theme>
        <ConfirmButton confirmLabel="Delete 3" label="Delete selection" onConfirm={onConfirm} warning="Are you sure?" />
      </Theme>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete selection' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Delete 3' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('should say why the action failed', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('The database is read-only'));
    render(
      <Theme>
        <ConfirmButton confirmLabel="Delete 3" label="Delete selection" onConfirm={onConfirm} warning="Are you sure?" />
      </Theme>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete selection' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Delete 3' }));

    expect((await screen.findByRole('alert')).textContent).toBe('The database is read-only');
  });
});
