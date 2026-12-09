import { useSyncExternalStore } from 'react';

import type { SessionStatus } from 'src/services/session';

import { getSessionStatus, subscribeSession } from 'src/services/session';

/** The session status, rendered again when a login, a logout or a 401 of the API changes it. */
function useSession(): SessionStatus {
  return useSyncExternalStore(subscribeSession, getSessionStatus);
}

export default useSession;
