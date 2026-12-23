import type { ReceivedMessage } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';

import { RESPONSE_TYPE } from 'src/constants';
import { unescapeHtml } from 'src/utils/unescapeHtml';

/**
 * A message of the server as the page keeps it, without the hints on how to show it. The server escapes the whole text
 * of the LLM, and not the pieces that it streams: the page keeps the text that the LLM wrote.
 */
export function toChatMessage({ date, id, isUser = false, noDelay, noScroll, ...body }: ReceivedMessage): ChatMessage {
  const common = { date: new Date(date), id, isOwn: isUser };
  if (body.type !== RESPONSE_TYPE.LLM_RESPONSE) return { ...body, ...common };
  return { ...body, ...common, content: { ...body.content, text: unescapeHtml(body.content.text) } };
}
