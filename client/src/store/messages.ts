import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';
import isEqual from 'lodash/isEqual';

import type { ResponseBody } from '@cv-assistant/contract/payloads.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

/** A message of the conversation as the chat shows it: a reply of the bot, or a message of the visitor. */
export type ChatMessage = {
  date: Date;
  id: string;
  isOwn: boolean;
  /** The chat does not scroll to the message. */
  noScroll?: boolean | undefined;
} & ResponseBody;

export const messagesState = atomWithReset<ChatMessage[]>([]);

/**
 * Write-only: adds a message, or replaces the message with the same id. A message equal to the one shown changes
 * nothing, so the chat does not scroll for it. A streamed text with a `&`, a `<` or a `>` is not equal to its final
 * one, where the server escapes them: the chat then scrolls to it, unless the visitor scrolled up.
 */
export const addMessageState = atom(null, (_get, set, message: ChatMessage) => {
  set(messagesState, (oldMessages) => {
    const existingIndex = oldMessages.findIndex((oldMessage) => oldMessage.id === message.id);
    if (existingIndex !== -1) {
      if (isEqual(oldMessages[existingIndex], message)) return oldMessages;
      return [...oldMessages.slice(0, existingIndex), message, ...oldMessages.slice(existingIndex + 1)];
    }
    return [...oldMessages, message];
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
