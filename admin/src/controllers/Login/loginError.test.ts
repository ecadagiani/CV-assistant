import { describe, expect, it } from 'vitest';

import { AdminApiError } from 'src/services/api';

import { formatDelay, loginError } from './loginError.ts';

describe('loginError', () => {
  it('explains each refusal of the login', () => {
    expect(loginError(new AdminApiError(401, { error: 'Wrong username or password' }))).toBe(
      'Wrong username or password.',
    );
    expect(loginError(new AdminApiError(429, { error: 'Too many' }, 840))).toBe(
      'Too many failed attempts from this IP. Try again in 14 minutes.',
    );
    expect(loginError(new AdminApiError(503))).toMatch(/ADMIN_PASSWORD must have at least 16 characters/);
    expect(loginError(new AdminApiError(0, { error: 'unreachable' }))).toMatch(/cannot be reached/);
    expect(loginError(new AdminApiError(400, { error: 'The username and the password must be strings' }))).toBe(
      'The username and the password must be strings',
    );
  });

  it('rounds a delay up to the minute past one minute', () => {
    expect(formatDelay(1)).toBe('1 second');
    expect(formatDelay(45)).toBe('45 seconds');
    expect(formatDelay(61)).toBe('2 minutes');
    expect(formatDelay(900)).toBe('15 minutes');
  });
});
