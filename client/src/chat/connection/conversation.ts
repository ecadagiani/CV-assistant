/** The life of the conversation on the page: one at a time, on the client's only socket. */
import type { AppStore } from 'src/store/types';
import type { PausableTimeout } from 'src/utils/pausableTimeout';

import { SERVER_SILENCE_DELAY, UNDO_DURATION } from 'src/constants';
import { answerState, streamingMessageIdState } from 'src/store/answer';
import { connectionPhaseState, isOpeningSlowState } from 'src/store/connection';
import { conversationState, EMPTY_CONVERSATION, undoableConversationState } from 'src/store/conversation';
import { userSecretState } from 'src/store/identity';
import { delay } from 'src/utils/delay';
import { startPausableTimeout } from 'src/utils/pausableTimeout';

import { joinConversation } from './joinConversation';
import { recoverAnswer } from './recoverAnswer';
import { startConversation } from './startConversation';

/** How long the last look for a missing answer can take. */
const LAST_LOOK_TIMEOUT = 2000; // ms

/** Aborts when the visitor leaves the conversation, so that nothing of it lands in the next one. */
let conversationController = new AbortController();

let undoTimeout: null | PausableTimeout = null;

/** Outlives a restart: the visitor can still be on the notice that offers the undo. */
let isUndoHeld = false;

export function leaveConversation(): void {
  conversationController.abort();
}

function enterConversation(store: AppStore, phase: 'joining' | 'starting'): AbortSignal {
  leaveConversation();
  conversationController = new AbortController();
  const { signal } = conversationController;
  store.set(connectionPhaseState, phase);
  store.set(isOpeningSlowState, false);
  store.set(streamingMessageIdState, null);
  const slowTimer = setTimeout(() => {
    store.set(isOpeningSlowState, true);
  }, SERVER_SILENCE_DELAY);
  signal.addEventListener('abort', () => {
    clearTimeout(slowTimer);
  });
  return signal;
}

/**
 * Opens the visitor's conversation, or a new one. On failure, logs the error and sets connectionPhaseState to `failed`.
 */
export async function openConversation(store: AppStore): Promise<void> {
  const signal = enterConversation(store, 'starting');
  try {
    const identity = await startConversation(store, signal);
    store.set(connectionPhaseState, 'joining');
    joinConversation(
      store,
      { ...identity, isGreeted: false },
      { onGreetingLost: openConversation, onRestart: restartConversation, signal },
    );
  } catch (err: unknown) {
    if (signal.aborted) return;
    console.error('open the conversation', err);
    store.set(connectionPhaseState, 'failed');
  }
}

function startUndoTimeout(store: AppStore): void {
  undoTimeout?.pause();
  undoTimeout = startPausableTimeout(() => {
    store.set(undoableConversationState, null);
  }, UNDO_DURATION);
  if (isUndoHeld) undoTimeout.pause();
}

/** Empties the page, then opens a new conversation for the same visitor, who has UNDO_DURATION to undo it. */
export function restartConversation(store: AppStore): void {
  const previous = store.get(conversationState);
  // a second press, before the new conversation has a message, must not lose the one to undo
  if (previous.messages.length > 0) {
    store.set(undoableConversationState, previous);
    startUndoTimeout(store);
  }
  store.set(conversationState, EMPTY_CONVERSATION);
  void openConversation(store);
}

export function undoRestart(store: AppStore): void {
  const undoable = store.get(undoableConversationState);
  const userSecret = store.get(userSecretState);
  if (!undoable?.id || !userSecret) return;

  const signal = enterConversation(store, 'joining');
  store.set(conversationState, {
    ...undoable,
    messages: undoable.messages.map((message) => ({ ...message, isPast: true })),
  });
  store.set(undoableConversationState, null);
  joinConversation(
    store,
    { conversationId: undoable.id, isGreeted: true, userSecret },
    { onGreetingLost: openConversation, onRestart: restartConversation, signal },
  );
}

/** In ms. */
export const undoTimeLeft = (): number => undoTimeout?.timeLeft() ?? 0;

/** Pauses the time left to undo, and returns the function that resumes it. */
export function holdUndo(): () => void {
  isUndoHeld = true;
  undoTimeout?.pause();
  return function releaseUndo() {
    isUndoHeld = false;
    undoTimeout?.resume();
  };
}

/**
 * Looks for the answer one last time, in the history, and marks it as missing when it does not come in time. It can
 * still arrive later. `waitSignal` aborts when the wait ends before that: the server or the visitor spoke, or the
 * connection dropped.
 */
export async function giveUpOnAnswer(store: AppStore, waitSignal: AbortSignal): Promise<void> {
  const lastLook = recoverAnswer(store, { onRestart: restartConversation, signal: conversationController.signal });
  await Promise.race([lastLook, delay(LAST_LOOK_TIMEOUT)]);
  if (!waitSignal.aborted) store.set(answerState, (answer) => (answer === 'pending' ? 'missing' : answer));
}
