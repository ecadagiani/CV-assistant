import { RESPONSE_ID, RESPONSE_ID_MAP } from '#resources/constants/responseId.ts';
import { RESPONSE_DATA } from '#resources/constants/responsesData.ts';

import type { ChatResponse } from '../../../controllers/responsesController/types.ts';
import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { getResponse } from '../../../controllers/responsesController/responses/index.ts';

function findTextResponses(message: ChatMessage): ChatResponse[] {
  // to avoid de-sync between textResponse and responseId: Only use responseId to find the response
  const { responseId } = message;
  if (responseId === undefined) throw new TypeError('The message has no response id');
  if (RESPONSE_ID_MAP[responseId] && RESPONSE_DATA[responseId]) {
    return getResponse(responseId)(message);
  }
  if (responseId === RESPONSE_ID.R_EMPTY) {
    return [];
  }

  if (responseId.startsWith(RESPONSE_ID.R_CAN_WORK_TECHNOLOGY)) {
    return getResponse(RESPONSE_ID.R_CAN_WORK_TECHNOLOGY)(message);
  }
  if (responseId.startsWith(RESPONSE_ID.R_COMPANY_EXPERIENCE)) {
    return getResponse(RESPONSE_ID.R_COMPANY_EXPERIENCE)(message);
  }
  if (responseId.startsWith(RESPONSE_ID.R_DID_WORK_TECHNOLOGY)) {
    return getResponse(RESPONSE_ID.R_DID_WORK_TECHNOLOGY)(message);
  }
  if (responseId.startsWith(RESPONSE_ID.R_SMALLTALK)) {
    return getResponse(RESPONSE_ID.R_SMALLTALK)(message);
  }

  return getResponse(RESPONSE_ID.R_FALLBACK)(message);
}

const findTextResponsesMiddleware: ChatMiddleware = () => (next) => async (message) => {
  message.responses = findTextResponses(message);
  await next(message);
};

export default findTextResponsesMiddleware;
