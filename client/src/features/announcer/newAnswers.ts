import type { AnswerMessage, Exchange } from 'src/store/exchanges';

import { RESPONSE_TYPE } from 'src/constants';

/** The server announces an answer of the LLM before its first word. */
const hasSomethingToSay = (answer: AnswerMessage): boolean =>
  answer.type !== RESPONSE_TYPE.LLM_RESPONSE || answer.content.text.trim() !== '';

/**
 * The answers to say to a visitor who does not see the page: those of the last exchange, each one once it is complete.
 * Neither the history, which they already know, nor a text that is still being written.
 */
export const newAnswers = (exchange: Exchange | undefined, streamingMessageId: null | string): AnswerMessage[] =>
  (exchange?.answers ?? []).filter(
    (answer) => !answer.isPast && answer.id !== streamingMessageId && hasSomethingToSay(answer),
  );
