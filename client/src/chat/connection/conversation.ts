/** The life of the conversation on the page: one at a time, on the one socket of the client. */
import type { AppStore } from 'src/store/types';
import type { PausableTimeout } from 'src/utils/pausableTimeout';

import { SERVER_SILENCE_DELAY, UNDO_DURATION } from 'src/constants';
import { answerState, streamingMessageIdState } from 'src/store/answer';
import { connectionPhaseState, isOpeningSlowState, isOpeningState } from 'src/store/connection';
import { conversationState, EMPTY_CONVERSATION, undoableConversationState } from 'src/store/conversation';
import { userIdState } from 'src/store/identity';
import { delay } from 'src/utils/delay';
import { startPausableTimeout } from 'src/utils/pausableTimeout';

import type { ConversationControls } from './conversationControls';

import { joinConversation } from './joinConversation';
import { recoverAnswer } from './recoverAnswer';
import { startConversation } from './startConversation';

/** How long the last look for a missing answer can take: the visitor has waited enough. */
const LAST_LOOK_TIMEOUT = 2000; // ms

/** Cancels, when it aborts, all that the conversation still expects: its start, its connection, its layouts to come. */
let current = new AbortController();

/** The time left to undo the last restart. The next restart puts another one in its place. */
let undoTimeout: null | PausableTimeout = null;

/** Whether this time stands still, for the last restart and for the next one. */
let isUndoHeld = false;

/** What the handlers of the conversation on the page need. */
const currentControls = (): ConversationControls => ({
  reopen: (store) => {
    void openConversation(store);
  },
  restart: restartConversation,
  signal: current.signal,
});

/** Leaves the conversation on the page: nothing of it can arrive any more. */
export function leaveConversation(): void {
  current.abort();
}

/** Leaves the conversation on the page for another one, and gives what the handlers of that one need. */
function enterConversation(store: AppStore, phase: 'joining' | 'starting'): ConversationControls {
  leaveConversation();
  current = new AbortController();
  store.set(connectionPhaseState, phase);
  store.set(isOpeningSlowState, false);
  store.set(streamingMessageIdState, null);
  const slowTimer = setTimeout(() => {
    if (store.get(isOpeningState)) store.set(isOpeningSlowState, true);
  }, SERVER_SILENCE_DELAY);
  current.signal.addEventListener('abort', () => {
    clearTimeout(slowTimer);
  });
  return currentControls();
}

/**
 * Opens the conversation of the visitor, or a new one: asks /api/start for its ids and its old messages, then connects
 * the socket to it. A failure is logged, and connectionState tells it.
 */
export async function openConversation(store: AppStore): Promise<void> {
  const controls = enterConversation(store, 'starting');
  try {
    const ids = await startConversation(store, controls.signal);
    store.set(connectionPhaseState, 'joining');
    joinConversation(store, { ...ids, isInitialized: false }, controls);
  } catch (err: unknown) {
    if (controls.signal.aborted) return;
    console.error('open the conversation', err);
    store.set(connectionPhaseState, 'failed');
  }
}

/**
 * Empties the page, then opens a new conversation of the same visitor. The last one can come back for UNDO_DURATION ms,
 * not counted while holdUndo holds them.
 */
export function restartConversation(store: AppStore): void {
  const left = store.get(conversationState);
  // a second press, before the new conversation has a message, leaves the first one to give back
  if (left.messages.length > 0) {
    store.set(undoableConversationState, left);
    undoTimeout?.pause();
    undoTimeout = startPausableTimeout(() => {
      store.set(undoableConversationState, null);
    }, UNDO_DURATION);
    if (isUndoHeld) undoTimeout.pause();
  }
  store.set(conversationState, EMPTY_CONVERSATION);
  void openConversation(store);
}

/** Gives back the conversation that the last restart took away, as it was, and leaves the new one. */
export function undoRestart(store: AppStore): void {
  const undoable = store.get(undoableConversationState);
  const userId = store.get(userIdState);
  if (!undoable?.id || !userId) return;

  const controls = enterConversation(store, 'joining');
  store.set(conversationState, {
    ...undoable,
    // the visitor has read and heard them
    messages: undoable.messages.map((message) => ({ ...message, isPast: true })),
  });
  store.set(undoableConversationState, null);
  joinConversation(store, { conversationId: undoable.id, isInitialized: true, userId }, controls);
}

/** The time left to undo the last restart, in ms. */
export const undoTimeLeft = (): number => undoTimeout?.timeLeft() ?? 0;

/** Holds the time left to undo a restart. Gives the function that lets it go on. */
export function holdUndo(): () => void {
  isUndoHeld = true;
  undoTimeout?.pause();
  return function releaseUndo() {
    isUndoHeld = false;
    undoTimeout?.resume();
  };
}

/**
 * Ends the wait for an answer after a silence of the server: looks for it one last time, then gives it up. It can still
 * come later. `waitSignal` aborts when this wait is over before that, or starts again: the server spoke, the connection
 * changed, or the visitor did something else.
 */
export async function endWait(store: AppStore, waitSignal: AbortSignal): Promise<void> {
  await Promise.race([recoverAnswer(store, currentControls()), delay(LAST_LOOK_TIMEOUT)]);
  if (!waitSignal.aborted) store.set(answerState, (answer) => (answer === 'pending' ? 'missing' : answer));
}
