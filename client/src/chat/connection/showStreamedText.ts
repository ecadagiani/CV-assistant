import type { StreamChunk } from '@cv-assistant/contract/payloads.ts';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { awaitLateAnswerState, streamingMessageIdState } from 'src/store/answer';
import { lastMessageState, messagesState } from 'src/store/messages';

/** Shows what the LLM has written so far: each chunk holds the whole text. */
export function showStreamedText(store: AppStore, { content, isDone, messageId }: StreamChunk): void {
  if (store.get(lastMessageState)?.id === messageId) store.set(awaitLateAnswerState);
  store.set(streamingMessageIdState, isDone || content.trim() === '' ? null : messageId);

  store.set(messagesState, (messages) => {
    const streamed = messages.find(({ id }) => id === messageId);
    if (streamed?.type !== RESPONSE_TYPE.LLM_RESPONSE) return messages;
    // a new message even for the same text: it is news of the server, see useWatchServerSilence
    const updated = { ...streamed, content: { ...streamed.content, text: content } };
    return messages.map((message) => (message === streamed ? updated : message));
  });
}
