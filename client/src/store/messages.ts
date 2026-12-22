import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import type { ResponseBody } from '@cv-assistant/contract/payloads.ts';

/** A message of the conversation as the chat shows it: a reply of the bot, or a message of the visitor. */
export type ChatMessage = {
  date: Date;
  id: string;
  isOwn: boolean;
  /** The message comes from the history that /api/start sent: nothing announces it as a new one. */
  isPast?: boolean | undefined;
  /** The chat does not scroll to the message. */
  noScroll?: boolean | undefined;
} & ResponseBody;

export const messagesState = atomWithReset<ChatMessage[]>([]);

/** Compares two messages as JSON: they come from the server, through one schema that sets the order of their keys. */
const isSameMessage = (one: ChatMessage, other: ChatMessage): boolean => JSON.stringify(one) === JSON.stringify(other);

/**
 * Write-only: adds a message, or replaces the message with the same id. A message equal to the one shown changes
 * nothing, so the chat does not scroll for it. A streamed text with a `&`, a `<` or a `>` is not equal to its final
 * one, where the server escapes them: the chat then scrolls to it, unless the visitor scrolled up.
 */
export const addMessageState = atom(null, (_get, set, message: ChatMessage) => {
  set(messagesState, (oldMessages) => {
    const shown = oldMessages.find(({ id }) => id === message.id);
    if (!shown) return [...oldMessages, message];
    if (isSameMessage(shown, message)) return oldMessages;
    return oldMessages.map((oldMessage) => (oldMessage === shown ? message : oldMessage));
  });
});

export const messageStateWithContent = atom((get) => {
  const messages = get(messagesState);
  return messages.filter((message) => 'content' in message && !!message.content);
});

export const lastMessageState = atom((get) => {
  const messages = get(messagesState);
  return messages[messages.length - 1];
});
