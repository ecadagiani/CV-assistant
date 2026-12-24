import type { AppStore } from 'src/store/types';

/**
 * What the handlers of a conversation need to act on it. Given by conversation.ts, which they cannot import: it imports
 * them.
 */
export type ConversationControls = {
  /** Opens it again, from /api/start. */
  reopen: (store: AppStore) => void;
  /** Leaves it for a new one. */
  restart: (store: AppStore) => void;
  /** Aborted when the visitor leaves it: what is still to come is not for the next one. */
  signal: AbortSignal;
};
