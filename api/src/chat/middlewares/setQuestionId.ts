import { makeQuestionIdCompanyExperience, QUESTION_ID, QUESTION_ID_MAP } from '#resources/constants/questionId.ts';

import type { ChatMessage, ChatMiddleware } from '../types.ts';

import { USER_MESSAGE_TYPE } from '../../constants.ts';
import { findCompanyName, isAboutCompany } from '../../controllers/responsesController/companyRequest.ts';
import { findTriggeredId } from '../visitorRequest.ts';

/** Names the question, for the statistics and for the buttons, which do not propose it again. */
export const setQuestionId: ChatMiddleware = async ({ message }, next) => {
  message.questionId = findQuestionId(message);
  await next();
};

export function findQuestionId(message: ChatMessage): string {
  switch (message.userMessage.type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      return QUESTION_ID.Q_CONTACT_SIMPLE_CANCEL;
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      return QUESTION_ID.Q_CONTACT_SIMPLE_SEND;
    case USER_MESSAGE_TYPE.INITIATE:
      return QUESTION_ID.Q_INITIATE;
    default:
      if (isAboutCompany(message)) return makeQuestionIdCompanyExperience(findCompanyName(message));
      return findTriggeredId(QUESTION_ID_MAP, message) ?? QUESTION_ID.Q_UNKNOWN;
  }
}
