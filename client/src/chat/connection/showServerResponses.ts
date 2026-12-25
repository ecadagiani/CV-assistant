import type { ReceivedResponses } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { followAnswerLanguage } from 'src/i18n';
import { answerState, awaitMissingAnswerAction } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { showInputAction } from 'src/store/input';
import { addMessageAction, messagesState, setQuestionLanguageAction } from 'src/store/messages';
import { showSuggestedRepliesAction } from 'src/store/suggestedReplies';
import { delay } from 'src/utils/delay';

import { toChatMessage } from './toChatMessage';

/** Given by conversation.ts, which these modules cannot import: it imports them. */
export type ConversationHandlers = {
  /** The assistant asks for a new conversation. */
  onRestart: (store: AppStore) => void;
  /** Aborts when the visitor leaves the conversation. */
  signal: AbortSignal;
};

/** The time between two messages, so that the visitor sees them come one by one. */
const MESSAGE_PAUSE = 500; // ms

/** What is left of the pause after a message of this date, in ms. The server's clock can be ahead. */
const pauseLeft = (lastDate: number): number =>
  Math.min(MESSAGE_PAUSE, Math.max(0, lastDate + MESSAGE_PAUSE - Date.now()));

/**
 * Whether the visitor wrote again since the streamed text that this answer completes. An error that comes after some
 * text has a new id and no completesResponseId: a late one is shown as a new answer.
 */
function isLate(messages: ChatMessage[], completesResponseId: string): boolean {
  const textIndex = messages.findIndex(({ id }) => id === completesResponseId);
  return messages.slice(textIndex + 1).some(({ isOwn }) => isOwn);
}

/**
 * Shows an answer: its messages one by one, then its form and its buttons once it is whole.
 *
 * A streamed answer comes in three steps (ServerResponses, in the contract): an empty message with `keepWaiting`; its
 * text, in `send_stream` chunks (showStreamedText); then the complete message, with the same id, which replaces the
 * text without a pause. If the visitor has written again by then, it only updates the text.
 */
export async function showServerResponses(
  store: AppStore,
  { buttons, completesResponseId, input, keepWaiting, language, languageSource, responses }: ReceivedResponses,
  { onRestart, signal }: ConversationHandlers,
): Promise<void> {
  const messages = store.get(messagesState);
  const shownIds = new Set(messages.map(({ id }) => id));

  if (completesResponseId && isLate(messages, completesResponseId)) {
    for (const response of responses.filter(({ id }) => shownIds.has(id)))
      store.set(addMessageAction, toChatMessage(response));
    return;
  }

  store.set(awaitMissingAnswerAction);
  if (language) store.set(setQuestionLanguageAction, language);
  if (language && languageSource) followAnswerLanguage(language, languageSource);

  // the greeting comes before the conversation is open, and shows at once
  const isGreeting = store.get(connectionPhaseState) !== 'open';
  let lastDate = messages.at(-1)?.date.getTime() ?? 0;
  for (const response of responses) {
    if (!isGreeting && !response.noDelay && !shownIds.has(response.id)) await delay(pauseLeft(lastDate));
    if (signal.aborted) return;

    if (response.type === RESPONSE_TYPE.RESTART) {
      // an undo must not await this answer again
      store.set(answerState, 'none');
      onRestart(store);
      return;
    }
    store.set(addMessageAction, toChatMessage(response));
    lastDate = Date.now();
  }

  if (input) store.set(showInputAction, input);
  if (keepWaiting) return;
  if (buttons) store.set(showSuggestedRepliesAction, buttons);
  store.set(answerState, 'none');
}
