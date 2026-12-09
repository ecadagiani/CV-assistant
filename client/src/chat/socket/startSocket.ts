import type { CancelToken } from 'axios';

import uniqueId from 'lodash/uniqueId';

import type { StartRequest, StartResponse } from '@cv-assistant/contract/payloads.ts';
import type { AppStore } from 'src/store/chat';

import { ORIGIN_QUERY_PARAM } from 'src/constants';
import api from 'src/services/api';
import { emitEventChatStart } from 'src/services/event';
import { parseStartResponse } from 'src/services/serverSchemas';
import { buttonsState } from 'src/store/buttons';
import { conversationIdState, isChatLoaderVisibleState, isInputDisabledState, userIdState } from 'src/store/chat';
import { showInputState } from 'src/store/input';
import { messagesState } from 'src/store/messages';

/**
 * Calls /api/start, then fills the store with the user, the conversation and its old messages.
 * Resolves with the validated data of /api/start. Rejects when the API fails or answers without the ids,
 * and never settles when the request is cancelled.
 */
function startSocket(
  store: AppStore,
  { allConversations, conversationId, language, userId }: Omit<StartRequest, 'origin'>,
  cancelToken?: CancelToken,
): Promise<StartResponse> {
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

        store.set(
          messagesState,
          data.responses.map(({ date, id, isUser, noDelay, noScroll, ...body }) => ({
            ...body,
            date: new Date(date),
            id,
            isOwn: isUser ?? false,
            noScroll: false,
          })),
        );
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
          store.set(showInputState, data.input);
        }
        store.set(isInputDisabledState, false);
        store.set(isChatLoaderVisibleState, false);
        resolve(data);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && 'code' in err && err.code === 'ERR_CANCELED') return;
        console.error(err);
        store.set(isInputDisabledState, false);
        store.set(isChatLoaderVisibleState, false);
        reject(err instanceof Error ? err : new Error(String(err)));
      });
  });
}

export default startSocket;
