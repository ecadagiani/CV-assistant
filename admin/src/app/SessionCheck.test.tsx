import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminApiError, adminFetch } from 'src/services/api';
import { getSessionStatus, setSessionStatus } from 'src/services/session';
import Theme from 'src/ui/Theme';

import SessionCheck from './SessionCheck';

vi.mock('src/services/api', { spy: true });

beforeEach(() => {
  setSessionStatus('checking');
});

describe('SessionCheck', () => {
  it('should open the admin when the browser holds a session', async () => {
    vi.mocked(adminFetch).mockResolvedValue(undefined);

    render(
      <Theme>
        <SessionCheck />
      </Theme>,
    );

    await waitFor(() => {
      expect(getSessionStatus()).toBe('signedIn');
    });
  });

  it('should say why the admin cannot start', async () => {
    vi.mocked(adminFetch).mockRejectedValue(new AdminApiError(0, 'The admin API cannot be reached'));

    render(
      <Theme>
        <SessionCheck />
      </Theme>,
    );

    expect((await screen.findByRole('alert')).textContent).toContain('The admin API cannot be reached');
    expect(adminFetch).toHaveBeenCalledOnce();
  });

  it('should ask the API again when the visitor tries again', async () => {
    vi.mocked(adminFetch)
      .mockRejectedValueOnce(new AdminApiError(0, 'The admin API cannot be reached'))
      .mockResolvedValueOnce(undefined);
    render(
      <Theme>
        <SessionCheck />
      </Theme>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(getSessionStatus()).toBe('signedIn');
    });
  });
});
