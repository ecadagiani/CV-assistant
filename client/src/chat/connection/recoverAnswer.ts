import type { ReceivedMessage } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { lastMessageState, messagesState } from 'src/store/messages';

import type { ConversationControls } from './conversationControls';

import { showServerResponses } from './onSendResponseSocket';
import { fetchConversation } from './startConversation';

const isQuestion = <Message extends ChatMessage | ReceivedMessage>(
  message: Message,
): message is Extract<Message, { type: typeof RESPONSE_TYPE.USER_MESSAGE }> =>
  message.type === RESPONSE_TYPE.USER_MESSAGE;

/**
 * What answers the last question of the page in the history of the server. Nothing when the history ends with another
 * question, or with an earlier one of the same text: the last one never reached the server.
 */
function findAnswers(history: ReceivedMessage[], messages: ChatMessage[]): ReceivedMessage[] {
  const asked = history.findLast(isQuestion);
  const question = messages.findLast(isQuestion);
  if (!asked || !question || asked.content.type !== question.content.type) return [];
  // the server trims it
  if ((asked.content.content?.text ?? '') !== (question.content.content?.text ?? '').trim()) return [];

  const answers = history.slice(history.indexOf(asked) + 1);
  const earlierIds = new Set(messages.slice(0, messages.indexOf(question)).map(({ id }) => id));
  return answers.some(({ id }) => earlierIds.has(id)) ? [] : answers;
}

/**
 * Looks for the answer that the visitor waits for in the history of /api/start: the server sends an answer to the
 * connection that asked, even when it is lost, then keeps it. Shows it as if it had just come. Does nothing when it is
 * not there yet.
 */
export async function recoverAnswer(store: AppStore, controls: ConversationControls): Promise<void> {
  const lastMessage = store.get(lastMessageState);
  try {
    const { buttons, input, language, languageSource, responses } = await fetchConversation(store, {
      allConversations: false,
      signal: controls.signal,
    });
    // the server spoke meanwhile, or the visitor: the answer comes by itself, or is no longer awaited
    if (store.get(lastMessageState) !== lastMessage) return;

    const messages = store.get(messagesState);
    const answers = findAnswers(responses, messages);
    if (answers.length === 0) return;

    // the error that ends a text comes after what the visitor has read of it, not in its place
    const replacesShownText = ({ id, type }: ReceivedMessage) =>
      messages.some(
        (shown) =>
          shown.id === id &&
          shown.type === RESPONSE_TYPE.LLM_RESPONSE &&
          shown.type !== type &&
          shown.content.text.trim() !== '',
      );
    await showServerResponses(
      store,
      {
        buttons,
        input,
        language,
        languageSource,
        responses: answers.map((answer) =>
          replacesShownText(answer) ? { ...answer, id: `${answer.id}_end` } : answer,
        ),
      },
      controls,
    );
  } catch (err: unknown) {
    if (!controls.signal.aborted) console.error('recover the answer', err);
  }
}
