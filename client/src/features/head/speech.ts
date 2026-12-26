import type { Language } from '@cv-assistant/contract/constants.ts';
import type { Speech } from 'src/headEngine/types';
import type { AnswerMessage, Exchange } from 'src/store/exchanges';

import { RESPONSE_TYPE, UNREADABLE } from 'src/constants';
import { isAsked } from 'src/store/exchanges';
import { localize } from 'src/utils/localize';

/** Where a link leads, in Markdown: the page does not show it. */
const LINK_TARGETS = /(?<=\])(?:\([^)]*\)|\{[^}]*\})/g;

/** Empty for an answer without a text, such as the skills. */
function textOf(answer: AnswerMessage, language: Language): string {
  switch (answer.type) {
    case RESPONSE_TYPE.EVENT:
    case RESPONSE_TYPE.FILE:
    case RESPONSE_TYPE.IMAGE:
    case RESPONSE_TYPE.SKILLS:
    case RESPONSE_TYPE.TIMELINE:
    case UNREADABLE:
      return '';
    case RESPONSE_TYPE.LLM_RESPONSE:
    case RESPONSE_TYPE.TEXT_WITH_IMAGE:
      return localize(answer.content.text, language);
    case RESPONSE_TYPE.TEXT_RESPONSE:
      return localize(answer.content, language);
  }
}

/**
 * What the head says: the last text of the answer, unless it was there when the page opened. Until the answer is whole,
 * only what the LLM writes counts: any other text may just fill the wait.
 */
export function speechOf(
  exchange: Exchange | undefined,
  { isWhole, language }: { isWhole: boolean; language: Language },
): null | Speech {
  const answer = exchange?.answers.findLast(
    (message) =>
      !message.isPast &&
      (isWhole || message.type === RESPONSE_TYPE.LLM_RESPONSE) &&
      textOf(message, language).trim() !== '',
  );
  if (!exchange || !answer) return null;
  const text = textOf(answer, language).replaceAll(LINK_TARGETS, '');
  return { id: answer.id, isGreeting: !isAsked(exchange), text };
}
