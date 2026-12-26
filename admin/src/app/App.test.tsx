import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { setSessionStatus } from 'src/services/session';

import App from './App';

describe('App', () => {
  it('should show the login without a message when the visitor signed out', () => {
    setSessionStatus('signedOut');

    render(<App />);

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('should show the login with its reason when the session expired', () => {
    setSessionStatus('expired');

    render(<App />);

    expect(screen.getByRole('alert').textContent).toBe('Your session expired, sign in again.');
  });

  it('should ask for the login when the browser has no session', async () => {
    setSessionStatus('checking');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"Unauthorized"}', { status: 401 })));

    render(<App />);

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeDefined();
  });
});
