import first from 'lodash/first';
import last from 'lodash/last';
import uniqueId from 'lodash/uniqueId';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';
import type { AppStore } from 'src/store/chat';
import type { ChatMessage } from 'src/store/messages';

import { RESPONSE_TYPE } from 'src/constants';
import i18n from 'src/i18n';
import { emitEventChatReceiveMessage } from 'src/services/event';
import { parseServerResponses } from 'src/services/serverSchemas';
import { buttonsState } from 'src/store/buttons';
import { isAnswerPendingState } from 'src/store/chat';
import { showInputState } from 'src/store/input';
import { addMessageState, messagesState } from 'src/store/messages';
import { delay } from 'src/utils/delay';

import resetSocket from './resetSocket';

/** Adds a response to the chat, or replaces the one it already shows. */
function showResponse(store: AppStore, { date, id, isUser, noDelay, noScroll, ...body }: ServerMessage): void {
  store.set(addMessageState, { ...body, date: new Date(date), id, isOwn: false, noScroll: noScroll ?? false });
}

/**
 * Tells whether the complete message of a streamed answer comes too late to be the answer that the visitor waits for:
 * its text is gone since they reset the chat, or they wrote again after it.
 */
function isLate(messages: ChatMessage[], completesResponseId: string): boolean {
  const textIndex = messages.findIndex(({ id }) => id === completesResponseId);
  return textIndex === -1 || messages.slice(textIndex + 1).some(({ isOwn }) => isOwn);
}

/**
 * Handles the send_responses socket event: shows the buttons, the input and the messages of the server.
 * The complete message of a streamed answer replaces the streamed text, without delay. A late one only updates what is
 * shown (see isLate).
 * Two late events are not told apart from a new answer: the error of a stream that fails after some text, whose id is new, and the
 * start of a stream that the visitor asked for before a reset.
 * A payload that is not usable at all is reported and frees the chat, so that the visitor can write again.
 * `payload` is the payload of the event, not validated yet.
 */
async function onSendResponseSocket(store: AppStore, payload: unknown): Promise<void> {
  const serverResponse = parseServerResponses(payload);
  if (!serverResponse) {
    store.set(isAnswerPendingState, false);
    return;
  }
  const { buttons, completesResponseId, input, keepWaiting, language, responses } = serverResponse;
  const messages = store.get(messagesState);
  const lastMessage = last(messages);
  const shownIds = new Set(messages.map(({ id }) => id));

  if (completesResponseId && isLate(messages, completesResponseId)) {
    for (const response of responses.filter(({ id }) => shownIds.has(id))) showResponse(store, response);
    return;
  }

  // the lava lamp adds a ball for each response it receives: only the new ones count
  emitEventChatReceiveMessage({ ...serverResponse, responses: responses.filter(({ id }) => !shownIds.has(id)) });
  // the start of a streamed answer already gave its language, and the visitor may have changed it since
  if (language && !completesResponseId && i18n.language !== language) {
    void i18n.changeLanguage(language);
  }
  if (input) {
    store.set(showInputState, input);
  }
  if (buttons) {
    store.set(
      buttonsState,
      buttons.map((button) => ({
        ...button,
        id: uniqueId('button-'),
      })),
    );
  }

  // wait before first message (if noDelay is false), when it is a new one and we have a last message
  const firstResponse = first(responses);
  if (firstResponse && !firstResponse.noDelay && !shownIds.has(firstResponse.id) && lastMessage) {
    const nbMsBetweenLastMessage = Date.now() - lastMessage.date.getTime();
    await delay(Math.max(0, 500 - nbMsBetweenLastMessage));
  }

  if (!keepWaiting) {
    store.set(isAnswerPendingState, false); // reply is received => enable the input and hide the loader
  }

  // loop through messages and add them to the chat with a delay
  try {
    for (const [index, response] of responses.entries()) {
      // wait before each message (if noDelay is false) and we are not at the first message
      if (!response.noDelay && index > 0) {
        await delay(500);
      }

      if (response.type === RESPONSE_TYPE.RESTART) {
        resetSocket(store);
      } else {
        showResponse(store, response);
      }
    }
  } catch (err: unknown) {
    console.error(err);
  }
}

export default onSendResponseSocket;
