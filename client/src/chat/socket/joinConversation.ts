import type { StartResponse } from '@cv-assistant/contract/payloads.ts';
import type { AppStore } from 'src/store/chat';

import i18n from 'src/i18n';
import { parseRetryDelay } from 'src/services/serverSchemas';
import { connect, emitInitializeConversation, socket } from 'src/services/socket';
import { answerState, incognitoState, streamingMessageIdState } from 'src/store/chat';
import { connectionPhaseState } from 'src/store/connection';

import type { ConversationControls } from './conversationControls';

import { onSendResponseSocket } from './onSendResponseSocket';
import { onSendStreamSocket } from './onSendStreamSocket';
import { recoverAnswer } from './recoverAnswer';
import { sendWaitingMessage } from './sendMessage';

type JoinedConversation = {
  /** Whether the server has already answered `send_init` in this conversation: it greets the visitor once. */
  isInitialized: boolean;
} & Pick<StartResponse, 'conversationId' | 'userId'>;

/**
 * Connects the socket to a conversation, until the visitor leaves it. Each conversation has its own connection: the
 * answer that the server still prepares for another one goes to a closed connection.
 */
export function joinConversation(
  store: AppStore,
  { conversationId, isInitialized, userId }: JoinedConversation,
  controls: ConversationControls,
): void {
  let greeting: 'asked' | 'due' | 'given' = isInitialized ? 'given' : 'due';
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const openToVisitor = () => {
    greeting = 'given';
    store.set(connectionPhaseState, 'open');
    // look first: the message that waits is owed an answer once it leaves, and nothing of that one is lost
    if (store.get(answerState) !== 'none') void recoverAnswer(store, controls);
    sendWaitingMessage(store);
  };

  // the server ignores what comes before: not `connect`, which is too early
  socket.on('ready', () => {
    if (greeting === 'given') {
      openToVisitor();
    } else if (greeting === 'asked') {
      // it went to the connection that was lost: the history has it
      controls.reopen(store);
    } else {
      const isIncognito = store.get(incognitoState);
      emitInitializeConversation(userId, conversationId, i18n.language, isIncognito);
      greeting = 'asked';
      // the server gives none in incognito mode
      if (isIncognito) openToVisitor();
    }
  });

  socket.on('send_responses', async (payload) => {
    await onSendResponseSocket(store, payload, controls);
    // the greeting comes first in the conversation, before a message that waits
    if (greeting === 'asked') openToVisitor();
  });

  socket.on('send_stream', (payload) => {
    onSendStreamSocket(store, payload);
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
    // Socket.IO connects again by itself, except when the server closed the connection
    const isRefused = reason === 'io server disconnect' && retryTimer === undefined;
    store.set(connectionPhaseState, isRefused ? 'failed' : 'lost');
    // the rest of a text goes to the connection that asked for it
    store.set(streamingMessageIdState, null);
  });

  controls.signal.addEventListener('abort', () => {
    clearTimeout(retryTimer);
    socket.off();
    socket.disconnect();
  });

  connect(userId, conversationId);
}
