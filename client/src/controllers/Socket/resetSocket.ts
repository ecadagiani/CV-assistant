import { RESET } from 'jotai/utils';

import type { AppStore } from 'src/store/chat';

import i18n from 'src/i18n';
import { emitEventChatReset } from 'src/services/event';
import { emitInitializeConversation } from 'src/services/socket';
import { buttonsState } from 'src/store/buttons';
import { conversationIdState, incognitoState, showAllConversationsState, userIdState } from 'src/store/chat';
import { inputTypeState } from 'src/store/input';
import { messagesState } from 'src/store/messages';

import startSocket from './startSocket';

/**
 * Empties the conversation, then starts a new one for the same user.
 */
function resetSocket(store: AppStore): void {
  emitEventChatReset();
  store.set(conversationIdState, RESET);
  store.set(messagesState, RESET);
  store.set(buttonsState, RESET);
  store.set(inputTypeState, RESET);

  const userId = store.get(userIdState);
  const showAllConversations = store.get(showAllConversationsState);

  startSocket(store, {
    allConversations: showAllConversations,
    conversationId: null,
    language: i18n.language,
    userId,
  })
    .then((data) => {
      const incognitoMode = store.get(incognitoState);
      emitInitializeConversation(data.userId, data.conversationId, i18n.language, incognitoMode);
    })
    .catch((err: unknown) => {
      console.error('reset socket', err);
    });
}

export default resetSocket;
