import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ComputedFilter, MongoFilter } from '../types.ts';

import { USER_MESSAGE_TYPE } from '../../../../constants.ts';
import { QUOTA_SPENT_RESPONSE_IDS } from '../../../../models/message/quotaSpentResponseIds.ts';

/** How the LLM answered. */
const LLM_QUERIES: Record<string, MongoFilter> = {
  cached: { generated: false, responseId: RESPONSE_ID.R_LLM, semanticCacheCreated: false },
  generated: { generated: true, responseId: RESPONSE_ID.R_LLM },
  quota: { responseId: RESPONSE_ID.R_LLM_QUOTA },
  timeout: { responseId: RESPONSE_ID.R_LLM_TIMEOUT },
};

export const MESSAGE_COMPUTED_FILTERS: Record<string, ComputedFilter> = {
  // the visitor sent the contact form
  isContact: yesOrNo({ responseId: RESPONSE_ID.R_SEND_CONTACT_SIMPLE }),
  isError: yesOrNo({ responseId: RESPONSE_ID.R_ERROR }),
  // typed by the visitor, not sent by a button: such a message has an empty payload
  isFreeText: yesOrNo({
    'userMessage.content.payload': { $in: [null, ''] },
    'userMessage.type': USER_MESSAGE_TYPE.DEFAULT,
  }),
  isQuotaSpent: yesOrNo({ responseId: { $in: QUOTA_SPENT_RESPONSE_IDS } }),
  llm: { queries: LLM_QUERIES, type: { enum: Object.keys(LLM_QUERIES) } },
};

function yesOrNo(query: MongoFilter): ComputedFilter {
  return { queries: { false: { $nor: [query] }, true: query }, type: 'boolean' };
}
