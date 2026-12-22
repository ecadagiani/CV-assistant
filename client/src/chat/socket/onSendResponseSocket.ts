import first from 'lodash/first';
import last from 'lodash/last';
import uniqueId from 'lodash/uniqueId';

import type { AppStore } from 'src/store/chat';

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

/**
 * Handles the send_responses socket event: shows the buttons, the input and the messages of the server.
 * A response that the chat already shows, the streamed text of the LLM, is replaced in place, without delay.
 * A payload that is not usable at all is reported and frees the chat, so that the visitor can write again.
 * `payload` is the payload of the event, not validated yet.
 */
async function onSendResponseSocket(store: AppStore, payload: unknown): Promise<void> {
  const serverResponse = parseServerResponses(payload);
  if (!serverResponse) {
    store.set(isAnswerPendingState, false);
    return;
  }
  const { responses } = serverResponse;
  const messages = store.get(messagesState);
  const shownIds = new Set(messages.map(({ id }) => id));
  const newResponses = responses.filter(({ id }) => !shownIds.has(id));
  emitEventChatReceiveMessage({ ...serverResponse, responses: newResponses });
  if (serverResponse.language && i18n.language !== serverResponse.language) {
    void i18n.changeLanguage(serverResponse.language);
  }
  if (serverResponse.input) {
    store.set(showInputState, serverResponse.input);
  }
  if (serverResponse.buttons) {
    store.set(
      buttonsState,
      serverResponse.buttons.map((button) => ({
        ...button,
        id: uniqueId('button-'),
      })),
    );
  }

  // wait before first message (if noDelay is false), when it is a new one and we have a last message
  const firstResponse = first(responses);
  const isFirstNew = firstResponse === first(newResponses);
  const lastMessage = last(messages);
  if (isFirstNew && !firstResponse?.noDelay && lastMessage) {
    const nbMsBetweenLastMessage = Date.now() - lastMessage.date.getTime();
    await delay(Math.max(0, 500 - nbMsBetweenLastMessage));
  }

  if (!serverResponse.keepWaiting) {
    store.set(isAnswerPendingState, false); // reply is received => enable the input and hide the loader
  }

  // loop through messages and add them to the chat with a delay
  try {
    for (const [index, message] of responses.entries()) {
      // wait before each message (if noDelay is false) and we are not at the first message
      if (!message.noDelay && index > 0) {
        await delay(500);
      }

      if (message.type === RESPONSE_TYPE.RESTART) {
        resetSocket(store);
      } else {
        const { date, id, isUser, noDelay, noScroll, ...body } = message;
        store.set(addMessageState, { ...body, date: new Date(date), id, isOwn: false, noScroll: noScroll ?? false });
      }
    }
  } catch (err: unknown) {
    console.error(err);
  }
}

export default onSendResponseSocket;
