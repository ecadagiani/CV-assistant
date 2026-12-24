import { atom } from 'jotai';

import type { ResponseBody, UserMessage } from '@cv-assistant/contract/payloads.ts';

import { RESPONSE_TYPE, UNREADABLE } from 'src/constants';

/** A message of the assistant or of the visitor, as the page keeps it. */
export type ChatMessage = {
  date: Date;
  id: string;
  isOwn: boolean;
  /** Set on the history and on what an undo gives back: a screen reader does not announce them. */
  isPast?: boolean | undefined;
} & ({ type: typeof UNREADABLE } | ResponseBody);

/** Whether the visitor wrote a message, on the page or in the history of the server. */
export const isFromVisitor = <Message extends Pick<ChatMessage, 'type'>>(
  message: Message,
): message is Extract<Message, { type: typeof RESPONSE_TYPE.USER_MESSAGE }> =>
  message.type === RESPONSE_TYPE.USER_MESSAGE;

/** Whether the visitor can read the start of a text of the LLM: it is empty when its stream begins. */
export const isTextStarted = (message: ChatMessage): boolean =>
  message.type === RESPONSE_TYPE.LLM_RESPONSE && message.content.text.trim() !== '';

export const messagesState = atom<ChatMessage[]>([]);

type OutgoingMessage = {
  content: UserMessage;
  date: Date;
  id: string;
  isOwn: true;
  type: typeof RESPONSE_TYPE.USER_MESSAGE;
};

/** What the visitor sent while the conversation was not open. It shows under the others, even those that arrive later. */
export const waitingMessageState = atom<null | OutgoingMessage>(null);

/** As JSON: both come from the server, through one schema that sets the order of their keys. */
const isSameMessage = (one: ChatMessage, other: ChatMessage): boolean => JSON.stringify(one) === JSON.stringify(other);

/** Write-only: adds a message, or replaces the one with its id. An equal one changes nothing, or the chat would scroll. */
export const addMessageState = atom(null, (_get, set, message: ChatMessage) => {
  set(messagesState, (messages) => {
    const shown = messages.find(({ id }) => id === message.id);
    if (!shown) return [...messages, message];
    if (isSameMessage(shown, message)) return messages;
    return messages.map((other) => (other === shown ? message : other));
  });
});

/** Write-only: the last question takes the language of its answer. One of the history already has its own. */
export const setQuestionLanguageState = atom(null, (_get, set, language: string) => {
  set(messagesState, (messages) => {
    const question = messages.findLast(isFromVisitor);
    if (!question || question.isPast || question.content.language === language) return messages;
    const answered = { ...question, content: { ...question.content, language } };
    return messages.map((message) => (message === question ? answered : message));
  });
});

/** A message that has a place in the conversation: a restart only empties it. */
export type ShownMessage = Exclude<ChatMessage, { type: typeof RESPONSE_TYPE.RESTART }>;

const isShown = (message: ChatMessage): message is ShownMessage =>
  message.type === UNREADABLE || ('content' in message && !!message.content);

export const shownMessagesState = atom((get): ShownMessage[] => {
  const messages = get(messagesState).filter(isShown);
  const waitingMessage = get(waitingMessageState);
  return waitingMessage ? [...messages, waitingMessage] : messages;
});

export const lastMessageState = atom((get) => get(waitingMessageState) ?? get(messagesState).at(-1));
