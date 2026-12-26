import { RESPONSE_ID } from '#resources/constants/responseId.ts';
import { RESPONSE_DATA } from '#resources/constants/responsesData.ts';

import type { ChatResponse } from '../../controllers/responsesController/types.ts';
import type { ChatMessage, ChatMiddleware } from '../types.ts';

import { buildPreparedAnswer } from '../../controllers/responsesController/preparedAnswer.ts';

/** Builds the prepared answer: texts, or layouts such as the timeline. */
export const setResponses: ChatMiddleware = async ({ message }, next) => {
  message.responses = buildAnswer(message);
  await next();
};

function buildAnswer(message: ChatMessage): ChatResponse[] {
  const { responseId = RESPONSE_ID.R_FALLBACK } = message;
  if (responseId === RESPONSE_ID.R_EMPTY) return [];
  // the id ends with the name of the company
  if (responseId.startsWith(RESPONSE_ID.R_COMPANY_EXPERIENCE)) {
    return buildPreparedAnswer(RESPONSE_ID.R_COMPANY_EXPERIENCE, message);
  }
  return buildPreparedAnswer(Object.hasOwn(RESPONSE_DATA, responseId) ? responseId : RESPONSE_ID.R_FALLBACK, message);
}
