import type { ReceivedMessage } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { isFromVisitor, isTextStarted, lastMessageState, messagesState } from 'src/store/messages';

import type { ConversationHandlers } from './showServerResponses';

import { showServerResponses } from './showServerResponses';
import { fetchConversation } from './startConversation';

/**
 * In the history, the error that ended a text has the id of that text: a new id puts it under what the visitor has
 * read, not in its place.
 */
function keepReadText(answer: ReceivedMessage, messages: ChatMessage[]): ReceivedMessage {
  if (answer.type === RESPONSE_TYPE.LLM_RESPONSE) return answer;
  const isTextRead = messages.some((message) => message.id === answer.id && isTextStarted(message));
  return isTextRead ? { ...answer, id: `${answer.id}_end` } : answer;
}

/**
 * Finds the answers to the last question of the page in the history of the server. None when the history ends with
 * another question, or with an earlier one of the same text: the last question never reached the server.
 */
export function findAnswers(history: ReceivedMessage[], messages: ChatMessage[]): ReceivedMessage[] {
  const asked = history.findLast(isFromVisitor);
  const question = messages.findLast(isFromVisitor);
  if (!asked || !question || asked.content.type !== question.content.type) return [];
  // the server trims the text that it keeps
  if ((asked.content.content?.text ?? '') !== (question.content.content?.text ?? '').trim()) return [];

  const answers = history.slice(history.indexOf(asked) + 1);
  const earlierIds = new Set(messages.slice(0, messages.indexOf(question)).map(({ id }) => id));
  if (answers.some(({ id }) => earlierIds.has(id))) return [];
  return answers.map((answer) => keepReadText(answer, messages));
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
