import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminApiError, adminFetch } from 'src/services/api';
import { getSessionStatus, setSessionStatus } from 'src/services/session';
import Theme from 'src/ui/Theme';

import SignOut from './SignOut';

vi.mock('src/services/api', { spy: true });

beforeEach(() => {
  setSessionStatus('signedIn');
});

describe('SignOut', () => {
  it('should sign out once the API ended the session', async () => {
    vi.mocked(adminFetch).mockResolvedValue(undefined);
    render(
      <Theme>
        <SignOut />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => {
      expect(getSessionStatus()).toBe('signedOut');
    });
  });

  it('should sign out when the session was already over', async () => {
    vi.mocked(adminFetch).mockRejectedValue(new AdminApiError(401, 'Unauthorized'));
    render(
      <Theme>
        <SignOut />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => {
      expect(getSessionStatus()).toBe('signedOut');
    });
  });

  it('should say why it failed when the session is still open', async () => {
    vi.mocked(adminFetch).mockRejectedValue(new AdminApiError(0, 'The admin API cannot be reached'));
    render(
      <Theme>
        <SignOut />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect((await screen.findByRole('alert')).textContent).toBe('The admin API cannot be reached');
    expect(getSessionStatus()).toBe('signedIn');
  });
});
