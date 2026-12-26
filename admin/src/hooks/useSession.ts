import { useSyncExternalStore } from 'react';

import type { SessionStatus } from 'src/services/session';

import { getSessionStatus, subscribeSession } from 'src/services/session';

export function useSession(): SessionStatus {
  return useSyncExternalStore(subscribeSession, getSessionStatus);
}
