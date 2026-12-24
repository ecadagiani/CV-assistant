import { makeResponseIdCompanyExperience, RESPONSE_ID, RESPONSE_ID_MAP } from '#resources/constants/responseId.ts';

import type { ChatMessage, ChatMiddleware } from '../types.ts';

import { isLanguage, USER_MESSAGE_TYPE } from '../../constants.ts';
import { findCompanyName, isAboutCompany } from '../../controllers/responsesController/companyRequest.ts';
import { findContactFailure } from '../contactFailure.ts';
import { findRequestedLanguage, findTriggeredId } from '../visitorRequest.ts';

/** Chooses the prepared answer. The fallback leaves the question to the LLM. */
export const setResponseId: ChatMiddleware = async ({ message }, next) => {
  message.responseId = chooseResponseId(message);
  await next();
};

export function chooseResponseId(message: ChatMessage): string {
  switch (message.userMessage.type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      return RESPONSE_ID.R_CANCEL_CONTACT_SIMPLE;
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      return findContactFailure(message)?.responseId ?? RESPONSE_ID.R_SEND_CONTACT_SIMPLE;
    case USER_MESSAGE_TYPE.INITIATE:
      return chooseGreeting(message);
    default:
      return chooseAnswer(message);
  }
}

function chooseGreeting({ isLongTimeNoSee, isNewConversation }: ChatMessage): string {
  if (isNewConversation) return RESPONSE_ID.R_FIRST_WELCOME;
  // a page opened again a moment later needs no other greeting
  return isLongTimeNoSee ? RESPONSE_ID.R_LONG_TIME_WELCOME : RESPONSE_ID.R_EMPTY;
}

function chooseAnswer(message: ChatMessage): string {
  if (message.isSupportedLanguage === false) return RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE;

  const language = findRequestedLanguage(message);
  if (language) return isLanguage(language) ? RESPONSE_ID.R_CHANGE_LANGUAGE : RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE;

  if (isAboutCompany(message)) return makeResponseIdCompanyExperience(findCompanyName(message));
  return findTriggeredId(RESPONSE_ID_MAP, message) ?? RESPONSE_ID.R_FALLBACK;
}
