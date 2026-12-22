import sanitizeHtml from 'sanitize-html';

import type { LlmStreamItem } from '../../../controllers/llmController/chat/index.ts';
import type { ChatMessage, ChatSocket } from '../../types.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { formatStreamStartToFront, getMessageId } from '../../../controllers/formatController/index.ts';
import { buildDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout/index.ts';

/**
 * Sends the text of the LLM to the client as it comes, in the first response of the message. Once the text is
 * complete, gives the message its final responses: the text without unsafe HTML, then the layouts that the LLM displays.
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
    text = response;
    completionTokens = totalTokens;
  }

  message.responses = [
    { content: { isVerified: false, text: sanitizeHtml(text) }, type: RESPONSE_TYPE.LLM_RESPONSE },
    ...buildDisplayedLayouts(message),
  ];
  message.tokens = { completion: completionTokens, embedding: message.tokens?.embedding };
}
