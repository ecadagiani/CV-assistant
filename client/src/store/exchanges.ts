/** The conversation as the page shows it: each message of the visitor with what answered it. */
import { atom } from 'jotai';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import type { ShownMessage } from './messages';

import { isFromVisitor, shownMessagesState } from './messages';
import { showAllConversationsState } from './urlFlags';

/** A question, a contact form sent or cancelled, or the opening of a conversation. */
export type VisitorMessage = Extract<ShownMessage, { type: typeof RESPONSE_TYPE.USER_MESSAGE }>;

export type AnswerMessage = Exclude<ShownMessage, VisitorMessage>;

export type Exchange = {
  answers: AnswerMessage[];
  /** Taken from the first message: it stays the same while the answers arrive. */
  id: string;
  /** Null for the greeting, which answers nothing. */
  question: null | VisitorMessage;
};

/** Whether the visitor asked for the answers. The history can hold a message without its type, after an error. */
export const isAsked = ({ question }: Exchange): boolean => {
  const type = question?.content.type;
  return type !== undefined && type !== USER_MESSAGE_TYPE.INITIATE;
};

/** Puts each answer under the message of the visitor that it follows. */
export function groupExchanges(messages: readonly ShownMessage[]): Exchange[] {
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

/**
 * The history holds an opening for each visit, and most of them got no answer. Such an opening shows only among several
 * conversations, as the line above the first question that follows.
 */
export const exchangesState = atom((get) => {
  const exchanges = groupExchanges(get(shownMessagesState));
  const showAllConversations = get(showAllConversationsState);
  return exchanges.filter((exchange, index) => {
    const next = exchanges[index + 1];
    const startsConversation = showAllConversations && next !== undefined && isAsked(next);
    return isAsked(exchange) || exchange.answers.length > 0 || startsConversation;
  });
});

export const currentExchangeState = atom((get) => get(exchangesState).at(-1));

/** Whether the visitor last asked a question, or sent or cancelled the contact form. */
export const lastVisitorMessageTypeState = atom((get) => get(currentExchangeState)?.question?.content.type);

/** The answers that need the whole height of the page. */
const LAYOUT_TYPES = new Set<AnswerMessage['type']>([
  RESPONSE_TYPE.EVENT,
  RESPONSE_TYPE.SKILLS,
  RESPONSE_TYPE.TIMELINE,
]);

export const hasLayoutAnswer = (exchange: Exchange | undefined): boolean =>
  exchange?.answers.some(({ type }) => LAYOUT_TYPES.has(type)) ?? false;
