import type { StartResponse } from '@cv-assistant/contract/payloads.ts';
import type { ReceivedStart } from 'src/services/serverSchemas';
import type { AppStore } from 'src/store/types';

import { ORIGIN_QUERY_PARAM } from 'src/constants';
import i18n from 'src/i18n';
import { postStart } from 'src/services/api';
import { parseStartResponse } from 'src/services/serverSchemas';
import { answerState } from 'src/store/answer';
import { headlineState } from 'src/store/headline';
import { conversationIdState, userIdState } from 'src/store/identity';
import { showInputState } from 'src/store/input';
import { messagesState } from 'src/store/messages';
import { showRepliesState } from 'src/store/replies';
import { showAllConversationsState } from 'src/store/urlFlags';

import { toChatMessage } from './toChatMessage';

/**
 * Asks /api/start for the conversation of the visitor, a new one when they have none.
 * Rejects when the API fails or answers without the ids, and when `signal` cancels the request.
 */
export async function fetchConversation(
  store: AppStore,
  { allConversations, signal }: { allConversations: boolean; signal: AbortSignal },
): Promise<ReceivedStart> {
  const answer = await postStart(
    {
      allConversations,
      conversationId: store.get(conversationIdState),
      language: i18n.language,
      origin: new URLSearchParams(window.location.search).get(ORIGIN_QUERY_PARAM),
      userId: store.get(userIdState),
    },
    signal,
  );
  signal.throwIfAborted();
  const data = parseStartResponse(answer);
  if (!data) throw new Error('Invalid answer of /api/start');
  return data;
}

/**
 * Fetches the conversation of the visitor, then fills the store with its ids, its old messages and the lines under the
 * name. Rejects as fetchConversation does: the store then stays as it is.
 */
export async function startConversation(
  store: AppStore,
  signal: AbortSignal,
): Promise<Pick<StartResponse, 'conversationId' | 'userId'>> {
  const data = await fetchConversation(store, { allConversations: store.get(showAllConversationsState), signal });
  const { buttons, conversationId, headline, input, responses, userId } = data;

  store.set(headlineState, headline ?? null);
  store.set(userIdState, userId);
  store.set(conversationIdState, conversationId);
  store.set(
    messagesState,
    responses.map((response) => ({ ...toChatMessage(response), isPast: true })),
  );
  // the history holds what an earlier connection owed
  store.set(answerState, 'none');
  if (buttons) store.set(showRepliesState, buttons);
  if (input) store.set(showInputState, input);
  return { conversationId, userId };
}
