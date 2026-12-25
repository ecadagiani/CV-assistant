import type { StreamChunk } from '@cv-assistant/contract/payloads.ts';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { awaitMissingAnswerAction, streamingMessageIdState } from 'src/store/answer';
import { lastMessageState, messagesState } from 'src/store/messages';

/** Shows what the LLM has written so far: each chunk holds the whole text. */
export function showStreamedText(store: AppStore, { content, isDone, messageId }: StreamChunk): void {
  if (store.get(lastMessageState)?.id === messageId) store.set(awaitMissingAnswerAction);
  store.set(streamingMessageIdState, isDone || content.trim() === '' ? null : messageId);

  store.set(messagesState, (messages) => {
    const streamed = messages.find(({ id }) => id === messageId);
    if (streamed?.type !== RESPONSE_TYPE.LLM_RESPONSE) return messages;
    // always a new object, even for the same text: useWatchServerSilence restarts its timer when the message changes
    const updated = { ...streamed, content: { ...streamed.content, text: content } };
    return messages.map((message) => (message === streamed ? updated : message));
  });
}
