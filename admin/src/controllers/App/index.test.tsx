import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SessionStatus } from 'src/services/session';

import { getSessionStatus, setSessionStatus, subscribeSession } from 'src/services/session';

import { DEFAULT_SORTS } from '../../../test/defaultSorts.ts';
import App from './index.tsx';

const META = {
  defaultSorts: DEFAULT_SORTS,
  filters: {
    bans: { active: 'boolean', type: { enum: ['COUNTRY', 'IP', 'IP_REGEX'] } },
    conversations: {},
    knowledges: {},
    'llm-limiters': {},
    messages: {},
    'semantic-caches': {},
    settings: {},
    users: {},
  },
  frontUrl: 'http://localhost:3000',
};

/** A fetch that answers by method and path. */
function api(routes: Record<string, [number, unknown?]>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const [status, body] = routes[`${init.method ?? 'GET'} ${url}`] ?? [404, { error: 'Not found' }];
      return Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status }));
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  setSessionStatus('checking');
});

describe('App', () => {
  it('shows the login without a session, then the admin once signed in', async () => {
    api({
      'GET /api/admin/meta': [200, META],
      'GET /api/admin/session': [401, { error: 'Unauthorized' }],
      'POST /api/admin/session': [204],
    });
    render(<App />);

    fireEvent.change(await screen.findByLabelText(/Username/), { target: { value: 'admin' } });
    // no session on the first load is not an expiry
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('link', { name: 'Bans' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
  });

  it('shows the remaining delay of a blocked login', async () => {
    api({
      'GET /api/admin/session': [401, { error: 'Unauthorized' }],
      'POST /api/admin/session': [429, { error: 'Too many failed logins from this IP' }],
    });
    render(<App />);

    fireEvent.change(await screen.findByLabelText(/Username/), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByText(/Too many failed attempts from this IP/)).toBeDefined();
  });

  it('says that the session expired when a request of the session answers 401', async () => {
    api({ 'GET /api/admin/meta': [401, { error: 'Unauthorized' }], 'GET /api/admin/session': [204] });
    render(<App />);

    expect(await screen.findByText('Your session expired, sign in again.')).toBeDefined();
  });

  it.each([
    ['answers', 204],
    ['has already expired', 401],
  ])('says nothing about an expiry after a sign out whose session %s', async (_case, deleteStatus) => {
    api({
      'DELETE /api/admin/session': [deleteStatus, deleteStatus === 401 ? { error: 'Unauthorized' } : undefined],
      'GET /api/admin/meta': [200, META],
      'GET /api/admin/session': [204],
    });
    render(<App />);
    const statuses: SessionStatus[] = [];
    const unsubscribe = subscribeSession(() => {
      statuses.push(getSessionStatus());
    });

    try {
      fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

      expect(await screen.findByRole('button', { name: 'Sign in' })).toBeDefined();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText('Your session expired, sign in again.')).toBeNull();
      // not even for one rendered frame before the plain login screen
      expect(statuses).not.toContain('expired');
    } finally {
      unsubscribe();
    }
  });
});
