/** The answer that the visitor waits for. */
import { atom } from 'jotai';

import { connectionPhaseState } from './connection';
import { lastMessageState, waitingMessageState } from './messages';

/** `pending` until the whole answer is there. `missing` after a long silence of the server: it can still come. */
export const answerState = atom<'missing' | 'none' | 'pending'>('none');

/** Write-only: the server was only slow, so a missing answer is awaited again. */
export const awaitMissingAnswerState = atom(null, (_get, set) => {
  set(answerState, (answer) => (answer === 'missing' ? 'pending' : answer));
});

/** The visitor sends one message at a time, but need not wait for an answer that a lost connection holds back. */
export const isSendingBlockedState = atom(
  (get) =>
    get(waitingMessageState) !== null || (get(answerState) === 'pending' && get(connectionPhaseState) !== 'lost'),
);

const streamedMessageIdState = atom<null | string>(null);

/**
 * The id of the answer being written, or null. A stream cut halfway sends no last chunk: it is over as soon as its
 * message is no longer the last one, or no longer awaited.
 */
export const streamingMessageIdState = atom(
  (get) => {
    const id = get(streamedMessageIdState);
    const isBeingWritten = get(answerState) === 'pending' && id === get(lastMessageState)?.id;
    return isBeingWritten ? id : null;
  },
  (_get, set, id: null | string) => {
    set(streamedMessageIdState, id);
  },
);

/** Whether the page shows that something is on its way. A text being written shows it by itself. */
export const isWaitingVisibleState = atom(
  (get) =>
    (get(waitingMessageState) !== null || get(answerState) === 'pending') &&
    get(connectionPhaseState) !== 'failed' &&
    get(streamingMessageIdState) === null,
);
