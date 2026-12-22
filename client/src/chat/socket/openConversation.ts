import type { CancelToken } from 'axios';

import type { AppStore } from 'src/store/chat';

import i18n from 'src/i18n';
import { connect, emitInitializeConversation, socket } from 'src/services/socket';
import { conversationIdState, incognitoState, showAllConversationsState, userIdState } from 'src/store/chat';

import startSocket from './startSocket';

/**
 * Opens the conversation of the visitor: asks /api/start for its ids and its old messages, then connects the socket and
 * initializes the conversation on it. A failure is logged, and connectionState tells it.
 */
async function openConversation(store: AppStore, cancelToken?: CancelToken): Promise<void> {
  try {
    const { conversationId, userId } = await startSocket(
      store,
      {
        allConversations: store.get(showAllConversationsState),
        conversationId: store.get(conversationIdState),
        language: i18n.language,
        userId: store.get(userIdState),
      },
      cancelToken,
    );
    const initialize = () => {
      emitInitializeConversation(userId, conversationId, i18n.language, store.get(incognitoState));
    };
    // the socket of a conversation whose restart failed is still there, and sends no other "ready"
    if (socket.connected) {
      initialize();
    } else {
      connect(userId, conversationId);
      socket.once('ready', initialize);
    }
  } catch (err: unknown) {
    console.error('open the conversation', err);
  }
}

export default openConversation;
