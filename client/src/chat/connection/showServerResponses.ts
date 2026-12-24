import type { ReceivedResponses } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { followAnswerLanguage } from 'src/i18n';
import { answerState, awaitLateAnswerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { showInputState } from 'src/store/input';
import { addMessageState, messagesState, setQuestionLanguageState } from 'src/store/messages';
import { showRepliesState } from 'src/store/replies';
import { delay } from 'src/utils/delay';

import { toChatMessage } from './toChatMessage';

/** What ends the conversation on the page. */
export type ConversationEnd = {
  /** The assistant asks for a new conversation. */
  onRestart: (store: AppStore) => void;
  /** Aborts when the visitor leaves the conversation. */
  signal: AbortSignal;
};

/** The time between two messages, for the visitor to see them come one by one. */
const MESSAGE_PAUSE = 500; // ms

/** What is left of the pause after a message of this date, in ms. The clock of the server can be ahead. */
const pauseLeft = (lastDate: number): number =>
  Math.min(MESSAGE_PAUSE, Math.max(0, lastDate + MESSAGE_PAUSE - Date.now()));

/**
 * Whether the visitor wrote again since the streamed text that this answer completes. The error of a failed stream
 * completes nothing: a late one passes for a new answer.
 */
function isLate(messages: ChatMessage[], completesResponseId: string): boolean {
  const textIndex = messages.findIndex(({ id }) => id === completesResponseId);
  return messages.slice(textIndex + 1).some(({ isOwn }) => isOwn);
}

/** Shows an answer: its messages one by one, then its form and its buttons once it is whole. */
export async function showServerResponses(
  store: AppStore,
  { buttons, completesResponseId, input, keepWaiting, language, languageSource, responses }: ReceivedResponses,
  { onRestart, signal }: ConversationEnd,
): Promise<void> {
  const messages = store.get(messagesState);
  const shownIds = new Set(messages.map(({ id }) => id));

  if (completesResponseId && isLate(messages, completesResponseId)) {
    for (const response of responses.filter(({ id }) => shownIds.has(id)))
      store.set(addMessageState, toChatMessage(response));
    return;
  }

  store.set(awaitLateAnswerState);
  if (language) store.set(setQuestionLanguageState, language);
  if (language && languageSource) followAnswerLanguage(language, languageSource);

  // the greeting comes before the conversation is open, and shows at once
  const isGreeting = store.get(connectionPhaseState) !== 'open';
  let lastDate = messages.at(-1)?.date.getTime() ?? 0;
  for (const response of responses) {
    if (!isGreeting && !response.noDelay && !shownIds.has(response.id)) await delay(pauseLeft(lastDate));
    if (signal.aborted) return;

    if (response.type === RESPONSE_TYPE.RESTART) {
      // an undo must not wait for this answer again
      store.set(answerState, 'none');
      onRestart(store);
      return;
    }
    store.set(addMessageState, toChatMessage(response));
    lastDate = Date.now();
  }

  if (input) store.set(showInputState, input);
  if (keepWaiting) return;
  if (buttons) store.set(showRepliesState, buttons);
  store.set(answerState, 'none');
}
