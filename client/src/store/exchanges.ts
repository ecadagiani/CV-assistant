import { atom } from 'jotai';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import type { ShownMessage } from './messages';

import { shownMessagesState } from './messages';
import { showAllConversationsState } from './urlFlags';

/** A message of the visitor: a question, the contact form they sent or cancelled, or the opening of a conversation. */
export type VisitorMessage = Extract<ShownMessage, { type: typeof RESPONSE_TYPE.USER_MESSAGE }>;

export type AnswerMessage = Exclude<ShownMessage, VisitorMessage>;

/** A message of the visitor and what answered it. The answers that no message precedes, the greeting, have no question. */
export type Exchange = {
  answers: AnswerMessage[];
  /** The id of the question, or of the first answer without one: it stays the same while the answers arrive. */
  id: string;
  question: null | VisitorMessage;
};

const isFromVisitor = (message: ShownMessage): message is VisitorMessage => message.type === RESPONSE_TYPE.USER_MESSAGE;

/**
 * Whether the visitor asked for the answers: not for the greeting, nor for what follows the opening of the page. An
 * error of the server can leave an answer whose question was not stored, without a type: it has no title either.
 */
export const isAsked = ({ question }: Exchange): boolean => {
  const type = question?.content.type;
  return type !== undefined && type !== USER_MESSAGE_TYPE.INITIATE;
};

/**
 * Puts each answer under the message of the visitor that it follows. The history has an opening for each visit, which
 * nothing answers once the visitor is greeted: it is an exchange only when the page shows every conversation, for the
 * line that it draws above the next question.
 */
export function groupExchanges(messages: readonly ShownMessage[], showAllConversations: boolean): Exchange[] {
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
  return exchanges.filter((exchange, index) => {
    const next = exchanges[index + 1];
    return exchange.answers.length > 0 || isAsked(exchange) || (showAllConversations && !!next && isAsked(next));
  });
}

export const exchangesState = atom((get) => groupExchanges(get(shownMessagesState), get(showAllConversationsState)));

export const currentExchangeState = atom((get) => get(exchangesState).at(-1));

/** Whether an answer of each type is a layout, which needs the height of the page. */
const IS_LAYOUT = {
  EVENT: true,
  FILE: false,
  IMAGE: false,
  LLM_RESPONSE: false,
  SKILLS: true,
  TEXT_RESPONSE: false,
  TEXT_WITH_IMAGE: false,
  TIMELINE: true,
  UNREADABLE: false,
} satisfies Record<AnswerMessage['type'], boolean>;

export const hasLayoutAnswer = (exchange: Exchange | undefined): boolean =>
  exchange?.answers.some(({ type }) => IS_LAYOUT[type]) ?? false;
