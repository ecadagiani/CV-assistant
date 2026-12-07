import { parseStreamChunk } from 'src/services/serverSchemas';
import { isInputDisabledState } from 'src/store/chat';
import { messagesState } from 'src/store/messages';

/**
 * Handles the send_stream socket event: updates the text of the streamed message.
 * @param {import('jotai').Store} store - The Jotai store of the app.
 * @param {unknown} payload - The payload of the event, not validated yet. An invalid one is reported and
 * frees the input, in case it was the last chunk.
 */
async function onSendStreamSocket(store, payload) {
  const chunk = parseStreamChunk(payload);
  if (!chunk) {
    store.set(isInputDisabledState, false);
    return;
  }
  const { content, isDone, messageId } = chunk;
  if (!isDone) {
    store.set(isInputDisabledState, true);
  } else {
    store.set(isInputDisabledState, false);
  }

  store.set(messagesState, (messages) => {
    const messageIndex = messages.findIndex((message) => message.id === messageId);
    if (messageIndex === -1) return messages;
    return [
      ...messages.slice(0, messageIndex),
      {
        ...messages[messageIndex],
        content: {
          ...messages[messageIndex].content,
          text: content,
        },
      },
      ...messages.slice(messageIndex + 1),
    ];
  });
}

export default onSendStreamSocket;
