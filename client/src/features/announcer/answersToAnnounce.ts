import type { AnswerMessage, Exchange } from 'src/store/exchanges';

import { RESPONSE_TYPE } from 'src/constants';

/** An answer of the LLM comes empty, before its first word. */
const hasSomethingToSay = (answer: AnswerMessage): boolean =>
  answer.type !== RESPONSE_TYPE.LLM_RESPONSE || answer.content.text.trim() !== '';

/** The answers of the last exchange that are complete. Not those of the history, which the visitor already knows. */
export const getAnswersToAnnounce = (
  exchange: Exchange | undefined,
  streamingMessageId: null | string,
): AnswerMessage[] =>
  (exchange?.answers ?? []).filter(
    (answer) => !answer.isPast && answer.id !== streamingMessageId && hasSomethingToSay(answer),
  );
