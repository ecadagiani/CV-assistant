import BPromise from 'bluebird';
import { first, last, uniqueId } from 'lodash';

import { RESPONSE_TYPE } from 'src/constants';
import i18n from 'src/i18n';
import { emitEventChatReceiveMessage } from 'src/services/event';
import { parseServerResponses } from 'src/services/serverSchemas';
import { buttonsState } from 'src/store/buttons';
import { isChatLoaderVisibleState, isInputDisabledState } from 'src/store/chat';
import { inputTypeState } from 'src/store/input';
import { addMessageState, messagesState } from 'src/store/messages';

import resetSocket from './resetSocket';

/**
 * Handles the send_responses socket event: shows the buttons, the input and the messages of the server.
 * A payload that is not usable at all is reported and frees the chat, so that the visitor can write again.
 * @param {import('jotai').Store} store - The Jotai store of the app.
 * @param {unknown} payload - The payload of the event, not validated yet.
 */
async function onSendResponseSocket(store, payload) {
  const serverResponse = parseServerResponses(payload);
  if (!serverResponse) {
    store.set(isInputDisabledState, false);
    store.set(isChatLoaderVisibleState, false);
    return;
  }
  emitEventChatReceiveMessage(serverResponse);
  if (serverResponse.language && i18n.language !== serverResponse.language) {
    i18n.changeLanguage(serverResponse.language);
  }
  if (serverResponse.input) {
    store.set(inputTypeState, serverResponse.input);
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

  // wait before first message (if noDelay is false) and we have a last message
  const lastMessage = last(store.get(messagesState));
  if (!first(serverResponse.responses)?.noDelay && lastMessage?.date) {
    const nbMsBetweenLastMessage = new Date() - lastMessage.date;
    await BPromise.delay(Math.max(0, 500 - nbMsBetweenLastMessage));
  }

  if (!serverResponse?.keepWaiting) {
    store.set(isInputDisabledState, false); // reply is received => enable the input
    store.set(isChatLoaderVisibleState, false); // reply is received => hide the loader
  }

  // loop through messages and add them to the chat with a delay
  await BPromise.each(serverResponse.responses, async (message, index) => {
    // wait before each message (if noDelay is false) and we are not at the first message
    if (!message.noDelay && index > 0) {
      await BPromise.delay(500);
    }

    if (message.type === RESPONSE_TYPE.RESTART) {
      resetSocket(store);
      return;
    }

    store.set(addMessageState, {
      content: message?.content,
      date: new Date(message.date),
      id: message.id,
      isOwn: false,
      noScroll: message?.noScroll || false,
      type: message.type,
    });
  }).catch((err) => {
    console.error(err);
  });
}

export default onSendResponseSocket;
