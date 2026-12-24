import { describe, expect, it } from 'vitest';

import { AdminApiError } from 'src/services/api';

import { loginError } from './loginError';

describe('loginError', () => {
  it.each([
    [0, 'The admin API cannot be reached. Check that the API is running, then try again.'],
    [401, 'Wrong username or password.'],
    [429, 'Too many failed attempts from this IP. Try again later.'],
    [
      503,
      'Sign-in is disabled: in production, ADMIN_PASSWORD must have at least 16 characters. Set a longer one in the .env of the server, then restart the API.',
    ],
    [400, 'The reason of the API'],
  ])('should explain a login that answers %d', (status, text) => {
    expect(loginError(new AdminApiError(status, 'The reason of the API'))).toBe(text);
  });

  it.each([
    [1, 'Too many failed attempts from this IP. Try again in 1 second.'],
    [45, 'Too many failed attempts from this IP. Try again in 45 seconds.'],
    [61, 'Too many failed attempts from this IP. Try again in 2 minutes.'],
    [900, 'Too many failed attempts from this IP. Try again in 15 minutes.'],
  ])('should give the delay to wait when the login is blocked for %d s', (retryAfter, text) => {
    expect(loginError(new AdminApiError(429, 'Too many failed logins', { retryAfter }))).toBe(text);
  });
});
