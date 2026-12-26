import type { AppStore } from 'src/store/types';

import i18n from 'src/i18n';
import { parseRetryDelay, parseServerResponses, parseStreamChunk } from 'src/services/serverSchemas';
import { connect, emitInitializeConversation, socket } from 'src/services/socket';
import { answerState, streamingMessageIdState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { isReadOnlyState } from 'src/store/urlFlags';

import type { ConversationHandlers } from './showServerResponses';

import { recoverAnswer } from './recoverAnswer';
import { sendWaitingMessage } from './sendMessage';
import { showServerResponses } from './showServerResponses';
import { showStreamedText } from './showStreamedText';

type JoinedConversation = {
  conversationId: string;
  /** The server greets once per conversation: not again after an undo. */
  isGreeted: boolean;
  userId: string;
};

type JoinHandlers = {
  /** The greeting went to a lost connection: only the history has it. */
  onGreetingLost: (store: AppStore) => Promise<void>;
} & ConversationHandlers;

/** Connects the socket to a conversation. Each has its own connection: a late answer never lands in the next one. */
export function joinConversation(
  store: AppStore,
  { conversationId, isGreeted, userId }: JoinedConversation,
  { onGreetingLost, onRestart, signal }: JoinHandlers,
): void {
  let greeting: 'asked' | 'due' | 'given' = isGreeted ? 'given' : 'due';
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const openToVisitor = () => {
    greeting = 'given';
    store.set(connectionPhaseState, 'open');
    // before sendWaitingMessage, which sets answerState to 'pending' for a message that has no answer to recover
    if (store.get(answerState) !== 'none') void recoverAnswer(store, { onRestart, signal });
    sendWaitingMessage(store);
  };

  const askForGreeting = () => {
    const incognitoMode = store.get(isReadOnlyState);
    emitInitializeConversation({ conversationId, incognitoMode, language: i18n.language, userId });
    greeting = 'asked';
    // the server sends no greeting in incognito mode
    if (incognitoMode) openToVisitor();
  };

  // `ready`, not `connect`: the server ignores what it receives before it is ready
  socket.on('ready', () => {
    if (greeting === 'given') openToVisitor();
    else if (greeting === 'asked') void onGreetingLost(store);
    else askForGreeting();
  });

  socket.on('send_responses', async (payload) => {
    const responses = parseServerResponses(payload);
    if (responses) await showServerResponses(store, responses, { onRestart, signal });
    // unreadable: the visitor can write again
    else store.set(answerState, 'none');
    // the greeting comes first, before a message that waits
    if (greeting === 'asked') openToVisitor();
  });

  socket.on('send_stream', (payload) => {
    const chunk = parseStreamChunk(payload);
    if (chunk) showStreamedText(store, chunk);
  });

  socket.on('blocked', (payload) => {
    const retryDelay = parseRetryDelay(payload);
    if (retryDelay === null) return;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      socket.connect();
    }, retryDelay);
  });

  socket.on('disconnect', (reason) => {
    // Socket.IO reconnects by itself, except when the server closed the connection
    const isRefused = reason === 'io server disconnect' && retryTimer === undefined;
    store.set(connectionPhaseState, isRefused ? 'failed' : 'lost');
    // the server sends the rest of a streamed text only to the connection that asked for it
    store.set(streamingMessageIdState, null);
  });

  signal.addEventListener('abort', () => {
    clearTimeout(retryTimer);
    socket.off();
    socket.disconnect();
  });

  connect({ conversationId, userId });
}
