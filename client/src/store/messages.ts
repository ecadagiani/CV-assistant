import { atom } from 'jotai';

import type { RESPONSE_TYPE } from '@cv-assistant/contract/constants.ts';
import type { ResponseBody, UserMessage } from '@cv-assistant/contract/payloads.ts';

/** A message of the conversation as the chat shows it: a reply of the bot, or a message of the visitor. */
export type ChatMessage = {
  date: Date;
  id: string;
  isOwn: boolean;
  /** The message comes back, from the history of /api/start or by an undo: nothing announces it as a new one. */
  isPast?: boolean | undefined;
} & ResponseBody;

export const messagesState = atom<ChatMessage[]>([]);

/** A message of the visitor that is still to send: its content is what the socket sends. */
export type OutgoingMessage = {
  content: UserMessage;
  date: Date;
  id: string;
  isOwn: true;
  type: typeof RESPONSE_TYPE.USER_MESSAGE;
};

/**
 * The message that waits for the conversation to open, or for the connection to come back. It is shown under all the
 * others: the history and the greeting, which arrive after it, come before it.
 */
export const waitingMessageState = atom<null | OutgoingMessage>(null);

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

export const messageStateWithContent = atom((get): ChatMessage[] => {
  const messages = get(messagesState).filter((message) => 'content' in message && !!message.content);
  const waitingMessage = get(waitingMessageState);
  return waitingMessage ? [...messages, waitingMessage] : messages;
});

export const lastMessageState = atom((get) => get(waitingMessageState) ?? get(messagesState).at(-1));
