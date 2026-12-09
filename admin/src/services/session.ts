/**
 * Whether the browser holds an admin session: `checking` until the first GET /api/admin/session answers, `expired`
 * when a request of a signed-in session answered 401, `signedOut` without a session or after a sign out.
 * It lives outside React because adminFetch, which is not a component, signs the app out on a 401.
 */
export type SessionStatus = 'checking' | 'expired' | 'signedIn' | 'signedOut';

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

/** A 401 of the API: the session expired if it was signed in, there is none if it was checking. */
export function endSession(): void {
  if (status === 'signedIn') setSessionStatus('expired');
  else if (status === 'checking') setSessionStatus('signedOut');
}
