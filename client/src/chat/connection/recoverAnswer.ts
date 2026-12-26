import type { ReceivedMessage } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';
import type { AppStore } from 'src/store/types';

import { isFromVisitor, lastMessageState, messagesState } from 'src/store/messages';

import type { ConversationHandlers } from './showServerResponses';

import { showServerResponses } from './showServerResponses';
import { fetchConversation } from './startConversation';

/**
 * Finds the answers to the last question of the page in the history of the server. None when the history ends with
 * another question, or with an earlier one of the same text: the last question never reached the server.
 */
export function findAnswers(history: ReceivedMessage[], messages: ChatMessage[]): ReceivedMessage[] {
  const lastInHistory = history.findLast(isFromVisitor);
  const lastOnPage = messages.findLast(isFromVisitor);
  if (!lastInHistory || !lastOnPage || lastInHistory.content.type !== lastOnPage.content.type) return [];
  // the server trims the text that it keeps
  if ((lastInHistory.content.content?.text ?? '') !== (lastOnPage.content.content?.text ?? '').trim()) return [];

  const answers = history.slice(history.indexOf(lastInHistory) + 1);
  const earlierIds = new Set(messages.slice(0, messages.indexOf(lastOnPage)).map(({ id }) => id));
  return answers.some(({ id }) => earlierIds.has(id)) ? [] : answers;
}

/**
 * Looks for the awaited answer in the history of /api/start, and shows it as if it had just come. The server sends an
 * answer only to the connection that asked, even once it is lost, but its history keeps it.
 */
export async function recoverAnswer(store: AppStore, handlers: ConversationHandlers): Promise<void> {
  const lastMessage = store.get(lastMessageState);
  try {
    const conversation = await fetchConversation(store, { allConversations: false, signal: handlers.signal });
    // the server or the visitor spoke in the meantime: the answer comes by itself, or is no longer awaited
    if (store.get(lastMessageState) !== lastMessage) return;

    const answers = findAnswers(conversation.responses, store.get(messagesState));
    if (answers.length > 0) await showServerResponses(store, { ...conversation, responses: answers }, handlers);
  } catch (err: unknown) {
    if (!handlers.signal.aborted) console.error('recover the answer', err);
  }
}
