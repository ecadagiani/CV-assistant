import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import { ADMIN_PASSWORD, ADMIN_READ_KEY, ADMIN_USER, IS_PRODUCTION } from '../../config.ts';

export const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
export const MIN_PRODUCTION_PASSWORD_LENGTH = 16;
/** Nothing blocks an IP that tries keys: the length is what makes one impossible to guess. */
export const MIN_READ_KEY_LENGTH = 32;

/** When each session expires, by the hash of its token. In memory: a restart signs the admin out. */
const sessions = new Map<string, number>();

/** Refuses everything while ADMIN_USER or ADMIN_PASSWORD is not set. */
export function checkCredentials(username: string, password: string): boolean {
  if (!ADMIN_USER || !ADMIN_PASSWORD) return false;
  // both compared in constant time before the answer: its delay must not tell which one is wrong
  const isUserRight = timingSafeEqual(sha256(username), sha256(ADMIN_USER));
  const isPasswordRight = timingSafeEqual(sha256(password), sha256(ADMIN_PASSWORD));
  return isUserRight && isPasswordRight;
}

/** Refuses every key while ADMIN_READ_KEY is not set, or is too short. */
export function isReadKey(key: string): boolean {
  if (!ADMIN_READ_KEY || isReadKeyTooShort()) return false;
  return timingSafeEqual(sha256(key), sha256(ADMIN_READ_KEY));
}

/** False when ADMIN_READ_KEY is not set: the read key is then off on purpose. */
export function isReadKeyTooShort(): boolean {
  return !!ADMIN_READ_KEY && ADMIN_READ_KEY.length < MIN_READ_KEY_LENGTH;
}

/** False in production while the password is too short. */
export function isSessionLoginEnabled(): boolean {
  return !IS_PRODUCTION || (ADMIN_PASSWORD ?? '').length >= MIN_PRODUCTION_PASSWORD_LENGTH;
}

/** Opens a session and returns its token, of which only the hash is kept. */
export function createSession(): string {
  deleteExpiredSessions();
  const token = randomBytes(32).toString('base64url');
  sessions.set(hashToken(token), Date.now() + SESSION_DURATION_MS);
  return token;
}

export function hasSession(token: string | undefined): boolean {
  if (!token) return false;
  const expiresAt = sessions.get(hashToken(token)) ?? 0;
  return expiresAt > Date.now();
}

export function destroySession(token: string | undefined): void {
  if (token) sessions.delete(hashToken(token));
}

function deleteExpiredSessions(): void {
  for (const [tokenHash, expiresAt] of sessions) {
    if (expiresAt <= Date.now()) sessions.delete(tokenHash);
  }
}

function hashToken(token: string): string {
  return sha256(token).toString('hex');
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}
