import type { AppStore } from 'src/store/chat';

import { RESPONSE_TYPE } from 'src/constants';
import { parseStreamChunk } from 'src/services/serverSchemas';
import { answerState, streamingMessageIdState } from 'src/store/chat';
import { messagesState } from 'src/store/messages';

/**
 * Handles the send_stream socket event: updates the text of the streamed message.
 * `payload` is the payload of the event, not validated yet: an invalid one is reported and ignored, since the next
 * chunk, or the complete message, holds the whole text again.
 */
function onSendStreamSocket(store: AppStore, payload: unknown): void {
  const chunk = parseStreamChunk(payload);
  if (!chunk) return;
  const { content, isDone, messageId } = chunk;

  // the server was only slow
  if (store.get(messagesState).at(-1)?.id === messageId)
    store.set(answerState, (answer) => (answer === 'missing' ? 'pending' : answer));
  store.set(streamingMessageIdState, isDone || content.trim() === '' ? null : messageId);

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
