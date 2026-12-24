/** The answer that the visitor waits for. */
import { atom } from 'jotai';

import { connectionPhaseState } from './connection';
import { lastMessageState, waitingMessageState } from './messages';

/**
 * pending: until the answer is whole. missing: the server has been silent for too long (see useWatchServerSilence), and
 * the answer can still come.
 */
export const answerState = atom<'missing' | 'none' | 'pending'>('none');

/**
 * Whether the visitor must wait before they send again: their last message has not left, or its answer is on its way.
 * They need not wait for an answer whose connection is lost.
 */
export const isSendingBlockedState = atom(
  (get) =>
    get(waitingMessageState) !== null || (get(answerState) === 'pending' && get(connectionPhaseState) !== 'lost'),
);

const streamedMessageIdState = atom<null | string>(null);

/**
 * The id of the answer whose text is being written, or null. A stream can stop without its last piece: its message is
 * then no longer the last one, or no longer awaited.
 */
export const streamingMessageIdState = atom(
  (get) => {
    const id = get(streamedMessageIdState);
    return get(answerState) === 'pending' && id === get(lastMessageState)?.id ? id : null;
  },
  (_get, set, id: null | string) => {
    set(streamedMessageIdState, id);
  },
);

/** Whether the page shows that something is on its way. A text being written shows its own progress. */
export const isWaitingVisibleState = atom(
  (get) =>
    (get(waitingMessageState) !== null || get(answerState) === 'pending') &&
    get(connectionPhaseState) !== 'failed' &&
    get(streamingMessageIdState) === null,
);
