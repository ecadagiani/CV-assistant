import { uniqueId } from 'lodash';

import { ORIGIN_QUERY_PARAM } from 'src/constants';
import api from 'src/services/api';
import { emitEventChatStart } from 'src/services/event';
import { parseStartResponse } from 'src/services/serverSchemas';
import { buttonsState } from 'src/store/buttons';
import { conversationIdState, isChatLoaderVisibleState, isInputDisabledState, userIdState } from 'src/store/chat';
import { inputTypeState } from 'src/store/input';
import { messagesState } from 'src/store/messages';

/**
 * Calls /api/start, then fills the store with the user, the conversation and its old messages.
 * @param {import('jotai').Store} store - The Jotai store of the app.
 * @param {{ allConversations: boolean, conversationId: string|null, language: string, userId: string|null }} params - The start parameters.
 * @param {import('axios').CancelToken} [cancelToken] - Cancels the request.
 * @returns {Promise<import('contract/payloads').StartResponse>} - The validated data of /api/start. Rejects when the API fails or answers without the ids.
 */
function startSocket(store, { allConversations, conversationId, language, userId }, cancelToken = undefined) {
  return new Promise((resolve, reject) => {
    store.set(isInputDisabledState, true);
    store.set(isChatLoaderVisibleState, true);
    const searchParams = new URLSearchParams(window.location.search);
    const origin = searchParams.get(ORIGIN_QUERY_PARAM);
    api
      .postStart(
        {
          allConversations,
          conversationId,
          language,
          origin,
          userId,
        },
        cancelToken,
      )
      .then((response) => {
        const data = parseStartResponse(response.data);
        if (!data) throw new Error('Invalid answer of /api/start');
        emitEventChatStart(data);
        store.set(userIdState, data.userId);
        store.set(conversationIdState, data.conversationId);

        if (data.responses) {
          store.set(
            messagesState,
            data.responses.map((message) => ({
              content: message?.content,
              date: new Date(message.date),
              id: message.id,
              isOwn: message?.isUser || false,
              noScroll: false,
              type: message.type,
            })),
          );
        }
        if (data.buttons) {
          store.set(
            buttonsState,
            data.buttons.map((button) => ({
              ...button,
              id: uniqueId('button-'),
            })),
          );
        }
        if (data.input) {
          store.set(inputTypeState, data.input);
        }
        store.set(isInputDisabledState, false);
        store.set(isChatLoaderVisibleState, false);
        resolve(data);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        console.error(err);
        store.set(isInputDisabledState, false);
        store.set(isChatLoaderVisibleState, false);
        reject(err);
      });
  });
}

export default startSocket;
