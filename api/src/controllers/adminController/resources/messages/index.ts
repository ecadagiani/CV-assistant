import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';
import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { AdminResource } from '../types.ts';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../../../constants.ts';
import { MessageModel } from '../../../../models/message/index.ts';
import { DATE_FILTERS, enumOf } from '../shared.ts';
import { MESSAGE_COMPUTED_FILTERS } from './computedFilters.ts';

/** Read and removed only. */
export const messages: AdminResource = {
  computedFilters: MESSAGE_COMPUTED_FILTERS,
  defaultSort: { by: 'createdAt', direction: 'desc' },
  filters: {
    _id: 'id',
    conversation: 'id',
    detectedLanguage: 'text',
    'input.type': enumOf(INPUT_TYPE),
    'intent.displayName': enumOf(INTENTS),
    isDifferentLanguage: 'boolean',
    isInitiate: 'boolean',
    isLongTimeNoSee: 'boolean',
    isNewConversation: 'boolean',
    isNewUser: 'boolean',
    isSupportedLanguage: 'boolean',
    language: 'text',
    model: 'text',
    questionId: enumOf(QUESTION_ID),
    responseId: enumOf(RESPONSE_ID),
    semanticCache: 'id',
    'userMessage.content.payload': enumOf(PAYLOADS),
    'userMessage.language': 'text',
    'userMessage.type': enumOf(USER_MESSAGE_TYPE),
    ...DATE_FILTERS,
  },
  listFields: [
    'conversation',
    'userMessage.content.text',
    'userMessage.content.payload',
    'intent.displayName',
    'questionId',
    'responseId',
    'createdAt',
    'updatedAt',
  ],
  model: MessageModel,
  name: 'messages',
  remove: true,
};
