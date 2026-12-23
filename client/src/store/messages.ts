import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import type { ResponseBody } from '@cv-assistant/contract/payloads.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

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

export const botMessageLengthState = atom((get) => {
  const messages = get(messagesState);
  return messages.filter((message) => message.type !== RESPONSE_TYPE.USER_MESSAGE).length;
});

export const isChatJustOpenedState = atom((get) => {
  const messages = get(messagesState);
  const lastMessage = messages[messages.length - 1];
  // if the last message is a user initiate message, the chat just opened
  if (lastMessage?.type === RESPONSE_TYPE.USER_MESSAGE && lastMessage.content.type === USER_MESSAGE_TYPE.INITIATE) {
    return true;
  }
  // if user haven't sent any message yet, the chat just opened
  const userMessage = messages.find((message) => message.type === RESPONSE_TYPE.USER_MESSAGE);
  if (!userMessage) {
    return true;
  }
  return false;
});
