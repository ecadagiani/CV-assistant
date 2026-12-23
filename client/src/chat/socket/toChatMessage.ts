import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';
import type { ChatMessage } from 'src/store/messages';

/** A message of the server as the page keeps it, without the hints on how to show it. */
export function toChatMessage({ date, id, isUser = false, noDelay, noScroll, ...body }: ServerMessage): ChatMessage {
  return { ...body, date: new Date(date), id, isOwn: isUser };
}
