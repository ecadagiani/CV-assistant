import type { LlmStreamItem } from '../../../controllers/llmController/chat/index.ts';
import type { PopulatedConversation } from '../../../models/conversation/index.ts';
import type { ChatMessage, ChatSocket } from '../../types.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { formatStreamStartToFront, getMessageId } from '../../../controllers/formatController/index.ts';
import { buildDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout/index.ts';

/** The response that holds the text of the LLM: the first one of its message. */
export const toTextResponse = (text: string) => ({
  content: { isVerified: false, text },
  type: RESPONSE_TYPE.LLM_RESPONSE,
});

/** The text of the LLM in its message, from the response made by toTextResponse. */
export function getAnswerText(message: ChatMessage): string {
  return (message.responses[0]?.content as { text: string }).text;
}

/** Tells whether the message holds a text that the visitor can see. */
export function hasText(message: ChatMessage): boolean {
  return getAnswerText(message).trim() !== '';
}

/**
 * Sends the text of the LLM to the client as it comes, in the first response of the message, which keeps what the
 * visitor sees. Once the text is complete, adds the layouts that the LLM displays. The text stays as the LLM wrote it:
 * its readers show it as text, and removing what looks like a tag would damage its code, its links and its quotes.
 *
 * @throws {Error} When the stream fails, or ends without any text to show.
 */
export async function streamAnswer(
  socket: ChatSocket,
  conversation: PopulatedConversation,
  message: ChatMessage,
  items: AsyncIterable<LlmStreamItem> | Iterable<LlmStreamItem>,
): Promise<void> {
  message.repliedAt = new Date();
  socket.sendResponses(formatStreamStartToFront(message, conversation));

  let completionTokens: number | undefined;
  for await (const { isDone, response, totalTokens } of items) {
    socket.sendStream(getMessageId(message, 0), response, isDone);
    message.responses = [toTextResponse(response)];
    completionTokens = totalTokens;
  }

  message.responses.push(...buildDisplayedLayouts(message));
  message.tokens = { completion: completionTokens, embedding: message.tokens?.embedding };
  if (!hasText(message)) throw new Error('The LLM answered without text');
}
