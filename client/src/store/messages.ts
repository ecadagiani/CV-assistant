import { atom } from 'jotai';

import type { ResponseBody, UserMessage } from '@cv-assistant/contract/payloads.ts';

import { RESPONSE_TYPE, UNREADABLE } from 'src/constants';

/** A message of the conversation as the page keeps it: a reply of the bot, or a message of the visitor. */
export type ChatMessage = {
  date: Date;
  id: string;
  isOwn: boolean;
  /** The message comes back, from the history of /api/start or by an undo: nothing announces it as a new one. */
  isPast?: boolean | undefined;
} & ({ type: typeof UNREADABLE } | ResponseBody);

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
 * nothing, so the chat does not scroll for it.
 */
export const addMessageState = atom(null, (_get, set, message: ChatMessage) => {
  set(messagesState, (oldMessages) => {
    const shown = oldMessages.find(({ id }) => id === message.id);
    if (!shown) return [...oldMessages, message];
    if (isSameMessage(shown, message)) return oldMessages;
    return oldMessages.map((oldMessage) => (oldMessage === shown ? message : oldMessage));
  });
});

/**
 * Write-only: the language that the server found in the last question. The visitor sends the one of the page with it. A
 * question of the history already has its own.
 */
export const setQuestionLanguageState = atom(null, (_get, set, language: string) => {
  set(messagesState, (messages) => {
    const question = messages.findLast(({ type }) => type === RESPONSE_TYPE.USER_MESSAGE);
    if (question?.type !== RESPONSE_TYPE.USER_MESSAGE || question.isPast) return messages;
    if (question.content.language === language) return messages;
    const answered = { ...question, content: { ...question.content, language } };
    return messages.map((message) => (message === question ? answered : message));
  });
});

/** A message that has its place in the conversation: a restart only empties it. */
export type ShownMessage = Exclude<ChatMessage, { type: typeof RESPONSE_TYPE.RESTART }>;

const isShown = (message: ChatMessage): message is ShownMessage =>
  message.type === UNREADABLE || ('content' in message && !!message.content);

export const shownMessagesState = atom((get): ShownMessage[] => {
  const messages = get(messagesState).filter(isShown);
  const waitingMessage = get(waitingMessageState);
  return waitingMessage ? [...messages, waitingMessage] : messages;
});

export const lastMessageState = atom((get) => get(waitingMessageState) ?? get(messagesState).at(-1));
