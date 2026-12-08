/**
 * Whether the browser holds an admin session: `checking` until the first GET /api/admin/session answers.
 * It lives outside React because adminFetch, which is not a component, signs the app out on a 401.
 */
export type SessionStatus = 'checking' | 'signedIn' | 'signedOut';

let status: SessionStatus = 'checking';
const listeners = new Set<() => void>();

export function getSessionStatus(): SessionStatus {
  return status;
}

export function setSessionStatus(next: SessionStatus): void {
  if (next === status) return;
  status = next;
  listeners.forEach((listener) => {
    listener();
  });
}

/** Calls the listener after each change of the status; returns the function that stops it. */
export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
