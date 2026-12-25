import type { ReceivedMessage } from 'src/services/serverSchemas';
import type { ChatMessage } from 'src/store/messages';

import { RESPONSE_TYPE } from 'src/constants';
import { unescapeHtml } from 'src/utils/unescapeHtml';

/** Turns a message of the server into one of the page. The old answers of the LLM were stored with escaped HTML. */
export function toChatMessage({ date, id, isUser = false, noDelay, ...body }: ReceivedMessage): ChatMessage {
  const common = { date: new Date(date), id, isOwn: isUser };
  if (body.type !== RESPONSE_TYPE.LLM_RESPONSE) return { ...body, ...common };
  return { ...body, ...common, content: { ...body.content, text: unescapeHtml(body.content.text) } };
}
