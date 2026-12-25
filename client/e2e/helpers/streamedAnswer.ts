/** An answer whose text comes word by word, in the three steps that `ServerResponses` describes in the contract. */
import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket } from './fakeApi.ts';

import { serverLlmText } from '../../test/helpers/textMessages.ts';

/** Step 1: announces an answer, whose text is still empty. */
export function startStream(socket: ChatSocket, id: string): void {
  socket.sendResponses({ buttons: [], keepWaiting: true, responses: [{ ...serverLlmText(id, ''), noDelay: true }] });
}

/**
 * Steps 1 and 2: streams the text of an answer, all at once or with `wordDelay` ms between two words.
 * @returns step 3, for the test to end the answer with its layouts and its replies
 */
export function streamAnswer(socket: ChatSocket, answer: ServerResponses, wordDelay = 0): () => void {
  const [streamed] = answer.responses;
  if (streamed?.type !== 'LLM_RESPONSE') throw new TypeError('The first response of a streamed answer is its text');
  const { content, id: messageId } = streamed;

  startStream(socket, messageId);
  const words = content.text.split(' ');
  for (const index of words.keys()) {
    const sendWord = () => {
      socket.sendStream({
        content: words.slice(0, index + 1).join(' '),
        isDone: index === words.length - 1,
        messageId,
      });
    };
    if (wordDelay) setTimeout(sendWord, index * wordDelay);
    else sendWord();
  }
  return () => {
    socket.sendResponses({ ...answer, completesResponseId: messageId });
  };
}
