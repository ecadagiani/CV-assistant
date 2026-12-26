/**
 * Whether the browser holds a session: `checking` until the API says it, `expired` once it refuses a call of a session
 * that was open. It lives outside React for `adminFetch`, which ends it.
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

/** Calls the listener after each change, until the function it returns is called. */
export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** After a 401: the session that was open has expired, or there was none. */
export function endSession(): void {
  if (status === 'signedIn') setSessionStatus('expired');
  else if (status === 'checking') setSessionStatus('signedOut');
}
