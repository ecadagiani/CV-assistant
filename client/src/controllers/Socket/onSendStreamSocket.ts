import type { AppStore } from 'src/store/chat';

import { RESPONSE_TYPE } from 'src/constants';
import { parseStreamChunk } from 'src/services/serverSchemas';
import { isInputDisabledState } from 'src/store/chat';
import { messagesState } from 'src/store/messages';

/**
 * Handles the send_stream socket event: updates the text of the streamed message.
 * `payload` is the payload of the event, not validated yet. An invalid one is reported and
 * frees the input, in case it was the last chunk.
 */
function onSendStreamSocket(store: AppStore, payload: unknown): void {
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
    const streamed = messages[messageIndex];
    // Only the reply of the LLM is streamed
    if (streamed?.type !== RESPONSE_TYPE.LLM_RESPONSE) return messages;
    return [
      ...messages.slice(0, messageIndex),
      {
        ...streamed,
        content: {
          ...streamed.content,
          text: content,
        },
      },
      ...messages.slice(messageIndex + 1),
    ];
  });
}

export default onSendStreamSocket;
