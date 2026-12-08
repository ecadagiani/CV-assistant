import { COMPANY_ENTITY, TECHNOLOGY_ENTITY } from '#resources/constants/entity.ts';
import { INTENTS } from '#resources/constants/intents.ts';
import { getCompanyPayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';
import {
  makeQuestionIdCanWorkTechnology,
  makeQuestionIdCompanyExperience,
  makeQuestionIdDidWorkTechnology,
  makeQuestionIdSmalltalk,
  QUESTION_ID,
  QUESTION_ID_MAP,
} from '#resources/constants/questionId.ts';

import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import { getEntityValue } from '../../../controllers/nluController/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';

function findKey(value: string, searchKey: 'intents' | 'payloads' = 'intents'): string | undefined {
  return Object.keys(QUESTION_ID_MAP).find((key) => QUESTION_ID_MAP[key]?.[searchKey].includes(value));
}

function setQuestionId(message: ChatMessage): string {
  switch (message.userMessage.type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      return QUESTION_ID.Q_CONTACT_SIMPLE_CANCEL;
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      return QUESTION_ID.Q_CONTACT_SIMPLE_SEND;
    case USER_MESSAGE_TYPE.INITIATE:
      return QUESTION_ID.Q_INITIATE;
    default:
  }

  if (message.intent?.displayName) {
    if (message.intent.displayName.startsWith(INTENTS.SMALLTALKS_PREFIX)) {
      return makeQuestionIdSmalltalk(message.intent.displayName);
    }

    if (message.intent.displayName === INTENTS.Q_CAN_WORK_TECHNOLOGY) {
      const technology = getEntityValue(message.parameters, TECHNOLOGY_ENTITY.name);
      return makeQuestionIdCanWorkTechnology(technology);
    }

    if (message.intent.displayName === INTENTS.Q_DID_WORK_TECHNOLOGY) {
      const technology = getEntityValue(message.parameters, TECHNOLOGY_ENTITY.name);
      return makeQuestionIdDidWorkTechnology(technology);
    }

    if (message.intent.displayName === INTENTS.Q_COMPANY_EXPERIENCE) {
      const company = getEntityValue(message.parameters, COMPANY_ENTITY.name);
      return makeQuestionIdCompanyExperience(company);
    }
  }

  const payload = message.userMessage.content?.payload;
  if (payload) {
    if (payload.startsWith(PAYLOADS.COMPANY_EXPERIENCE)) {
      const company = getCompanyPayloadCompanyExperience(payload);
      return makeQuestionIdCompanyExperience(company);
    }
    const keyFindByPayload = findKey(payload, 'payloads');
    if (keyFindByPayload) {
      return keyFindByPayload;
    }
  }

  if (message.intent?.displayName) {
    const keyFindByIntent = findKey(message.intent.displayName, 'intents');
    if (keyFindByIntent) {
      return keyFindByIntent;
    }
  }
  return QUESTION_ID.Q_UNKNOWN;
}

const setQuestionIdMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  const questionId = setQuestionId(message);
  message.questionId = questionId;
  void logInfo({ conversationId: conversation._id, userId: conversation.user._id }, `set questionId: ${questionId}`);
  await next(message);
};

export default setQuestionIdMiddleware;
