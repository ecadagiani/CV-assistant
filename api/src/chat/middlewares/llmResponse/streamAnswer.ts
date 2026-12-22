import sanitizeHtml from 'sanitize-html';

import type { LlmStreamItem } from '../../../controllers/llmController/chat/index.ts';
import type { ChatMessage, ChatSocket } from '../../types.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { formatStreamStartToFront, getMessageId } from '../../../controllers/formatController/index.ts';
import { buildDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout/index.ts';

const toTextResponse = (text: string) => ({
  content: { isVerified: false, text },
  type: RESPONSE_TYPE.LLM_RESPONSE,
});

/** The id of the response that holds the text of the LLM, while the visitor sees no text in it. */
export function getBlankResponseId(message: ChatMessage): string | undefined {
  // the first response is the text of the LLM
  const { text } = message.responses[0]?.content as { text: string };
  return text.trim() ? undefined : getMessageId(message, 0);
}

/**
 * Sends the text of the LLM to the client as it comes, in the first response of the message, which keeps what the
 * visitor sees. Once the text is complete, gives the message its final responses: the text without unsafe HTML, then
 * the layouts that the LLM displays.
 *
 * @throws {Error} When the stream fails, or ends without any text to show.
 */
export async function streamAnswer(
  socket: ChatSocket,
  message: ChatMessage,
  items: AsyncIterable<LlmStreamItem> | Iterable<LlmStreamItem>,
): Promise<void> {
  message.repliedAt = new Date();
  socket.sendResponses(formatStreamStartToFront(message));

  let text = '';
  let completionTokens: number | undefined;
  for await (const { isDone, response, totalTokens } of items) {
    socket.sendStream(getMessageId(message, 0), response, isDone);
    message.responses = [toTextResponse(response)];
    text = response;
    completionTokens = totalTokens;
  }

  message.responses = [toTextResponse(sanitizeHtml(text)), ...buildDisplayedLayouts(message)];
  message.tokens = { completion: completionTokens, embedding: message.tokens?.embedding };
  if (getBlankResponseId(message)) throw new Error('The LLM answered without text');
}
