import type { ReceivedMessage } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { isFromVisitor, isTextStarted, lastMessageState, messagesState } from 'src/store/messages';

import type { ConversationEnd } from './showServerResponses';

import { showServerResponses } from './showServerResponses';
import { fetchConversation } from './startConversation';

/** Puts an error that ends a text after what the visitor has read of it: the server gives both the same id. */
function keepReadText(answer: ReceivedMessage, messages: ChatMessage[]): ReceivedMessage {
  if (answer.type === RESPONSE_TYPE.LLM_RESPONSE) return answer;
  const isTextRead = messages.some((message) => message.id === answer.id && isTextStarted(message));
  return isTextRead ? { ...answer, id: `${answer.id}_end` } : answer;
}

/**
 * Finds in the history of the server what answers the last question of the page. Nothing when the history ends with
 * another question, or with an earlier one of the same text: the last one never reached the server.
 */
export function findAnswers(history: ReceivedMessage[], messages: ChatMessage[]): ReceivedMessage[] {
  const asked = history.findLast(isFromVisitor);
  const question = messages.findLast(isFromVisitor);
  if (!asked || !question || asked.content.type !== question.content.type) return [];
  // the server trims it
  if ((asked.content.content?.text ?? '') !== (question.content.content?.text ?? '').trim()) return [];

  const answers = history.slice(history.indexOf(asked) + 1);
  const earlierIds = new Set(messages.slice(0, messages.indexOf(question)).map(({ id }) => id));
  if (answers.some(({ id }) => earlierIds.has(id))) return [];
  return answers.map((answer) => keepReadText(answer, messages));
}

/**
 * Looks for the awaited answer in the history of /api/start, and shows it as if it had just come. The server sends an
 * answer to the connection that asked, even a lost one, then keeps it.
 */
export async function recoverAnswer(store: AppStore, end: ConversationEnd): Promise<void> {
  const lastMessage = store.get(lastMessageState);
  try {
    const conversation = await fetchConversation(store, { allConversations: false, signal: end.signal });
    // the server or the visitor spoke meanwhile: the answer comes by itself, or is no longer awaited
    if (store.get(lastMessageState) !== lastMessage) return;

    const answers = findAnswers(conversation.responses, store.get(messagesState));
    if (answers.length > 0) await showServerResponses(store, { ...conversation, responses: answers }, end);
  } catch (err: unknown) {
    if (!end.signal.aborted) console.error('recover the answer', err);
  }
}
