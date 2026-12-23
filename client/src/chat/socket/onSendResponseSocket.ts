import type { ReceivedResponses } from 'src/services/serverSchemas';
import type { AppStore } from 'src/store/chat';
import type { ChatMessage } from 'src/store/messages';

import { RESPONSE_TYPE } from 'src/constants';
import i18n from 'src/i18n';
import { parseServerResponses } from 'src/services/serverSchemas';
import { showButtonsState } from 'src/store/buttons';
import { answerState } from 'src/store/chat';
import { connectionPhaseState } from 'src/store/connection';
import { showInputState } from 'src/store/input';
import { addMessageState, messagesState, setQuestionLanguageState } from 'src/store/messages';
import { delay } from 'src/utils/delay';

import type { ConversationControls } from './conversationControls';

import { toChatMessage } from './toChatMessage';

/** The time between two messages of the server, for the visitor to see them come one by one. */
const MESSAGE_PAUSE = 500; // ms

/**
 * Tells whether the complete message of a streamed answer comes too late to be the answer that the visitor waits for:
 * they wrote again after its text.
 */
function isLate(messages: ChatMessage[], completesResponseId: string): boolean {
  const textIndex = messages.findIndex(({ id }) => id === completesResponseId);
  return messages.slice(textIndex + 1).some(({ isOwn }) => isOwn);
}

/**
 * Shows an answer of the server: its messages one by one, then its input and its replies, once it is whole.
 * The complete message of a streamed answer replaces the streamed text, without delay. A late one only updates what is
 * shown (see isLate).
 * One late event is not told apart from a new answer: the error of a stream that fails after some text, whose id is new.
 */
export async function showServerResponses(
  store: AppStore,
  { buttons, completesResponseId, input, keepWaiting, language, responses }: ReceivedResponses,
  { restart, signal }: ConversationControls,
): Promise<void> {
  const messages = store.get(messagesState);
  const shownIds = new Set(messages.map(({ id }) => id));

  if (completesResponseId && isLate(messages, completesResponseId)) {
    for (const response of responses.filter(({ id }) => shownIds.has(id)))
      store.set(addMessageState, toChatMessage(response));
    return;
  }

  // the server was only slow: the rest of the answer is awaited again
  store.set(answerState, (answer) => (answer === 'missing' ? 'pending' : answer));

  // the greeting comes before the conversation is open, and answers no question: it shows at once, and speaks the
  // language that the page asked for, which the visitor may have changed since
  const isGreeting = store.get(connectionPhaseState) !== 'open';

  // the start of a streamed answer already gave its language, and the visitor may have changed it since
  if (language && !completesResponseId && !isGreeting) {
    store.set(setQuestionLanguageState, language);
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }

  let lastDate = messages.at(-1)?.date.getTime() ?? 0;
  for (const response of responses) {
    if (!isGreeting && !response.noDelay && !shownIds.has(response.id)) {
      // the clock of the server can be ahead
      await delay(Math.min(MESSAGE_PAUSE, Math.max(0, lastDate + MESSAGE_PAUSE - Date.now())));
    }
    if (signal.aborted) return;

    if (response.type === RESPONSE_TYPE.RESTART) {
      // it is the whole answer: an undo must not wait for it again
      store.set(answerState, 'none');
      restart(store);
      return;
    }
    store.set(addMessageState, toChatMessage(response));
    lastDate = Date.now();
  }

  if (input) store.set(showInputState, input);
  if (keepWaiting) return;
  // not before the end of the wait: the replies on the page are hidden until then, and keep their place
  if (buttons) store.set(showButtonsState, buttons);
  store.set(answerState, 'none');
}

/**
 * Handles the send_responses socket event. A payload that is not usable at all is reported and frees the chat, so that
 * the visitor can write again.
 * `payload` is the payload of the event, not validated yet.
 */
export async function onSendResponseSocket(
  store: AppStore,
  payload: unknown,
  controls: ConversationControls,
): Promise<void> {
  const serverResponses = parseServerResponses(payload);
  if (serverResponses) await showServerResponses(store, serverResponses, controls);
  else store.set(answerState, 'none');
}
