import { COMPANY_ENTITY, TECHNOLOGY_ENTITY } from '#resources/constants/entity.ts';
import { INTENTS } from '#resources/constants/intents.ts';
import { getCompanyPayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';
import {
  makeResponseIdCanWorkTechnology,
  makeResponseIdCompanyExperience,
  makeResponseIdDidWorkTechnology,
  makeResponseIdSmalltalk,
  RESPONSE_ID,
  RESPONSE_ID_MAP,
} from '#resources/constants/responseId.ts';

import type { TechnologyEntityData } from '../../../resourceShapes.ts';
import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { ERROR_CODES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { getEntityValue } from '../../../controllers/nluController/index.ts';

const technologyEntity: TechnologyEntityData = TECHNOLOGY_ENTITY;

function findKey(value: string, searchKey: 'intents' | 'payloads' = 'intents'): string | undefined {
  // an entry of RESPONSE_ID_MAP can have no payloads or no intents
  return Object.keys(RESPONSE_ID_MAP).find((key) => RESPONSE_ID_MAP[key]?.[searchKey]?.includes(value));
}

function setResponseId(message: ChatMessage): string {
  const {
    error = null,
    intent = null,
    isDifferentLanguage = false,
    isInitiate = false,
    isLongTimeNoSee = false,
    isNewConversation = false,
    isNewUser = false,
    isSupportedLanguage = true,
    parameters = null,
    userMessage,
  } = message;

  if (isInitiate) {
    if (isNewUser || isNewConversation) return RESPONSE_ID.R_FIRST_WELCOME;
    if (isLongTimeNoSee) return RESPONSE_ID.R_LONG_TIME_WELCOME;
    return RESPONSE_ID.R_EMPTY;
  }

  if (isDifferentLanguage && !isSupportedLanguage) {
    return RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE;
  }

  if (error?.name) {
    switch (error.name) {
      case ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR:
        // handle invalid email address error
        return RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_ADDRESS_INVALID;
      case ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR:
        // handle invalid email format error
        return RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_FORMAT_INVALID;
      case ERROR_CODES.TOO_MANY_EMAILS_SENDED_AT_TIME:
        // handle too many emails sended at time error
        return RESPONSE_ID.R_TOO_MANY_EMAIL_SENDED_AT_TIME;
      case ERROR_CODES.TOO_MANY_SIMPLE_CONTACT_BY_USER:
        // handle too many simple contact by language error
        return RESPONSE_ID.R_TOO_MANY_CONTACT_SIMPLE_BY_USER;
      default:
        return RESPONSE_ID.R_ERROR;
    }
  }

  switch (userMessage.type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      return RESPONSE_ID.R_CANCEL_CONTACT_SIMPLE;
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      return RESPONSE_ID.R_SEND_CONTACT_SIMPLE;
    default:
  }

  if (intent?.displayName === INTENTS.Q_CHANGE_LANGUAGE || userMessage.content?.payload === PAYLOADS.CHANGE_LANGUAGE) {
    const languageValue = getEntityValue(parameters, 'language');
    if (languageValue) {
      // if language is specified
      if (
        ['francais', 'french'].includes(languageValue.toLowerCase()) ||
        ['anglais', 'english'].includes(languageValue.toLowerCase())
      ) {
        // if language is supported
        return RESPONSE_ID.R_CHANGE_LANGUAGE;
      }
      return RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE;
    }
    return RESPONSE_ID.R_CHANGE_LANGUAGE;
  }

  if (intent?.displayName) {
    if (intent.displayName.startsWith(INTENTS.SMALLTALKS_PREFIX)) {
      return makeResponseIdSmalltalk(intent.displayName);
    }

    if (intent.displayName === INTENTS.Q_CAN_WORK_TECHNOLOGY) {
      const technology = getEntityValue(parameters, TECHNOLOGY_ENTITY.name);
      const technoLevel = technology === undefined ? undefined : technologyEntity.values[technology]?.level;
      return makeResponseIdCanWorkTechnology(technoLevel);
    }

    if (intent.displayName === INTENTS.Q_DID_WORK_TECHNOLOGY) {
      const technology = getEntityValue(parameters, TECHNOLOGY_ENTITY.name);
      return makeResponseIdDidWorkTechnology(technology);
    }

    if (intent.displayName === INTENTS.Q_COMPANY_EXPERIENCE) {
      const company = getEntityValue(parameters, COMPANY_ENTITY.name);
      return makeResponseIdCompanyExperience(company);
    }
  }

  const payload = userMessage.content?.payload;
  if (payload) {
    if (payload.startsWith(PAYLOADS.COMPANY_EXPERIENCE)) {
      const company = getCompanyPayloadCompanyExperience(payload);
      return makeResponseIdCompanyExperience(company);
    }
    const keyFindByPayload = findKey(payload, 'payloads');
    if (keyFindByPayload) return keyFindByPayload;
  }

  if (intent?.displayName) {
    const keyFindByIntent = findKey(intent.displayName, 'intents');
    if (keyFindByIntent) return keyFindByIntent;
  }
  return RESPONSE_ID.R_FALLBACK;
}

const setResponseIdMiddleware: ChatMiddleware = () => (next) => async (message) => {
  message.responseId = setResponseId(message);
  await next(message);
};

export default setResponseIdMiddleware;
