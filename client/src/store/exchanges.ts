import { atom } from 'jotai';

import { RESPONSE_TYPE } from 'src/constants';

import type { ChatMessage } from './messages';

import { messageStateWithContent } from './messages';

/** A message of the visitor: a question, the contact form they sent or cancelled, or the opening of a conversation. */
export type VisitorMessage = Extract<ChatMessage, { type: typeof RESPONSE_TYPE.USER_MESSAGE }>;

export type AnswerMessage = Exclude<ChatMessage, VisitorMessage>;

/** A message of the visitor and what answered it. The answers that no message precedes, the greeting, have no question. */
export type Exchange = {
  answers: AnswerMessage[];
  /** The id of the question, or of the first answer without one: it stays the same while the answers arrive. */
  id: string;
  question: null | VisitorMessage;
};

const isFromVisitor = (message: ChatMessage): message is VisitorMessage => message.type === RESPONSE_TYPE.USER_MESSAGE;

export function groupExchanges(messages: readonly ChatMessage[]): Exchange[] {
  const exchanges: Exchange[] = [];
  for (const message of messages) {
    const current = exchanges.at(-1);
    if (isFromVisitor(message)) {
      exchanges.push({ answers: [], id: message.id, question: message });
    } else if (current) {
      current.answers.push(message);
    } else {
      exchanges.push({ answers: [message], id: message.id, question: null });
    }
  }
  return exchanges;
}

export const exchangesState = atom((get) => groupExchanges(get(messageStateWithContent)));

export const currentExchangeState = atom((get) => get(exchangesState).at(-1));

const LONG_ANSWERS: ReadonlySet<ChatMessage['type']> = new Set([
  RESPONSE_TYPE.EVENT,
  RESPONSE_TYPE.SKILLS,
  RESPONSE_TYPE.TIMELINE,
]);

/** Whether an answer of the exchange is a layout that needs the height of the page. */
export const isLongExchange = (exchange: Exchange | undefined): boolean =>
  exchange?.answers.some(({ type }) => LONG_ANSWERS.has(type)) ?? false;
