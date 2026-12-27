import type { ReceivedStart } from 'src/services/serverSchemas';
import type { AppStore } from 'src/store/types';

import { ORIGIN_QUERY_PARAM } from 'src/constants';
import i18n from 'src/i18n';
import { postStart } from 'src/services/api';
import { parseStartResponse } from 'src/services/serverSchemas';
import { answerState } from 'src/store/answer';
import { headlineState } from 'src/store/headline';
import { conversationIdState, userSecretState } from 'src/store/identity';
import { showInputAction } from 'src/store/input';
import { messagesState } from 'src/store/messages';
import { showSuggestedRepliesAction } from 'src/store/suggestedReplies';
import { showAllConversationsState } from 'src/store/urlFlags';

import { toChatMessage } from './toChatMessage';

/** Asks /api/start for the visitor's conversation, or for a new one when they have none. */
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
      userSecret: store.get(userSecretState),
    },
    signal,
  );
  signal.throwIfAborted();
  const conversation = parseStartResponse(answer);
  if (!conversation) throw new Error('Invalid answer of /api/start');
  return conversation;
}

/** Fills the page with the visitor's conversation. When it rejects, the page stays as it is. */
export async function startConversation(
  store: AppStore,
  signal: AbortSignal,
): Promise<{ conversationId: string; userSecret: string }> {
  const { buttons, conversationId, headline, input, responses, userSecret } = await fetchConversation(store, {
    allConversations: store.get(showAllConversationsState),
    signal,
  });

  store.set(headlineState, headline ?? null);
  store.set(userSecretState, userSecret);
  store.set(conversationIdState, conversationId);
  store.set(
    messagesState,
    responses.map((response) => ({ ...toChatMessage(response), isPast: true })),
  );
  // if an earlier connection still owed an answer, the history has it
  store.set(answerState, 'none');
  if (buttons) store.set(showSuggestedRepliesAction, buttons);
  if (input) store.set(showInputAction, input);
  return { conversationId, userSecret };
}
