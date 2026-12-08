import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import { ADMIN_PASSWORD, ADMIN_USER, IS_PRODUCTION } from '../../../config/index.ts';

/** How long a session lasts after its login: also the maxAge of its cookie. */
export const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
const MIN_PRODUCTION_PASSWORD_LENGTH = 16;

/** The sessions of this API process, by the sha256 of their token: a restart logs the admin out. */
const sessions = new Map<string, number>();

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/** Compares in constant time: sha256 of both sides, then timingSafeEqual. False when ADMIN_USER or ADMIN_PASSWORD is unset. */
export function checkCredentials(username: string, password: string): boolean {
  if (!ADMIN_USER || !ADMIN_PASSWORD) return false;
  // both compared before either is read: the time does not tell which one is wrong
  const isUserRight = timingSafeEqual(sha256(username), sha256(ADMIN_USER));
  const isPasswordRight = timingSafeEqual(sha256(password), sha256(ADMIN_PASSWORD));
  return isUserRight && isPasswordRight;
}

/** False in production when ADMIN_PASSWORD has fewer than 16 characters. The basic auth routes ignore it. */
export function isSessionLoginEnabled(): boolean {
  return !IS_PRODUCTION || (ADMIN_PASSWORD ?? '').length >= MIN_PRODUCTION_PASSWORD_LENGTH;
}

function tokenKey(token: string): string {
  return sha256(token).toString('hex');
}

/** Removes the expired sessions: called at each login, so the map never grows past the logins of 12 hours. */
function purgeExpiredSessions(now: number): void {
  for (const [key, expiresAt] of sessions) {
    if (expiresAt <= now) sessions.delete(key);
  }
}

/** A random 32-byte token in base64url. Only its sha256 is kept, with its expiry 12 hours later. */
export function createSession(): string {
  const now = Date.now();
  purgeExpiredSessions(now);
  const token = randomBytes(32).toString('base64url');
  sessions.set(tokenKey(token), now + SESSION_DURATION_MS);
  return token;
}

export function hasSession(token: string | undefined): boolean {
  if (!token) return false;
  const key = tokenKey(token);
  const expiresAt = sessions.get(key);
  if (expiresAt === undefined) return false;
  if (expiresAt > Date.now()) return true;
  sessions.delete(key);
  return false;
}

export function destroySession(token: string | undefined): void {
  if (token) sessions.delete(tokenKey(token));
}
