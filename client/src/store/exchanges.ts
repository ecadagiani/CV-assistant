/** The conversation as the page shows it: each message of the visitor with its answers. */
import { atom } from 'jotai';

import { RESPONSE_TYPE, UNREADABLE, USER_MESSAGE_TYPE } from 'src/constants';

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

/** Whether the visitor asked for the answers. The history can hold a message without a type, after an error. */
export const isAsked = ({ question }: Exchange): boolean => {
  const type = question?.content.type;
  return type !== undefined && type !== USER_MESSAGE_TYPE.INITIATE;
};

export const isConversationStart = ({ question }: Exchange): boolean =>
  question?.content.type === USER_MESSAGE_TYPE.INITIATE;

/** Groups each message of the visitor with the answers that follow it. */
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
 * The history holds an opening for each visit, most of them without an answer. Those show only when the page has every
 * conversation, as the line above the first question that follows.
 */
export const exchangesState = atom((get) => {
  const exchanges = groupExchanges(get(shownMessagesState));
  const showAllConversations = get(showAllConversationsState);
  return exchanges.filter((exchange, index) => {
    const next = exchanges[index + 1];
    const isLineAboveQuestion = showAllConversations && next !== undefined && isAsked(next);
    return isAsked(exchange) || exchange.answers.length > 0 || isLineAboveQuestion;
  });
});

export const currentExchangeState = atom((get) => get(exchangesState).at(-1));

/** What the visitor did last: ask a question, send the contact form, or cancel it. */
export const lastVisitorMessageTypeState = atom((get) => get(currentExchangeState)?.question?.content.type);

/** A layout needs the whole height of the page. */
const IS_LAYOUT = {
  [RESPONSE_TYPE.EVENT]: true,
  [RESPONSE_TYPE.FILE]: false,
  [RESPONSE_TYPE.IMAGE]: false,
  [RESPONSE_TYPE.LLM_RESPONSE]: false,
  [RESPONSE_TYPE.SKILLS]: true,
  [RESPONSE_TYPE.TEXT_RESPONSE]: false,
  [RESPONSE_TYPE.TEXT_WITH_IMAGE]: false,
  [RESPONSE_TYPE.TIMELINE]: true,
  [UNREADABLE]: false,
} satisfies Record<AnswerMessage['type'], boolean>;

export const hasLayoutAnswer = (exchange: Exchange | undefined): boolean =>
  exchange?.answers.some(({ type }) => IS_LAYOUT[type]) ?? false;
