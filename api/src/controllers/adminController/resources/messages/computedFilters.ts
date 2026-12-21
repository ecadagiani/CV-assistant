import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ComputedFilter, MongoFilter } from '../types.ts';

import { USER_MESSAGE_TYPE } from '../../../../constants.ts';

/** A yes-or-no filter: `true` keeps the messages that match the query, `false` the others. */
function booleanFilter(query: MongoFilter): ComputedFilter {
  return { toQuery: (value) => (value === 'true' ? query : { $nor: [query] }), type: 'boolean' };
}

/** How the LLM gave the answer. */
const LLM_QUERIES: Record<string, MongoFilter> = {
  cached: { generated: false, responseId: RESPONSE_ID.R_LLM, semanticCacheCreated: false },
  generated: { generated: true, responseId: RESPONSE_ID.R_LLM },
  quota: { responseId: RESPONSE_ID.R_LLM_QUOTA },
  timeout: { responseId: RESPONSE_ID.R_LLM_TIMEOUT },
};

/** The filters of the messages that are not one of their paths. */
export const MESSAGE_COMPUTED_FILTERS: Record<string, ComputedFilter> = {
  // the visitor sent the contact form
  isContact: booleanFilter({ responseId: RESPONSE_ID.R_SEND_CONTACT_SIMPLE }),
  isError: booleanFilter({ responseId: RESPONSE_ID.R_ERROR }),
  // a question the LLM did not answer because the quota was spent: R_FALLBACK until that answer had its own id
  isFallback: booleanFilter({ responseId: { $in: [RESPONSE_ID.R_FALLBACK, RESPONSE_ID.R_LLM_QUOTA] } }),
  // typed by the visitor rather than sent by a button: the chat saves the payload of a typed message as ''
  isFreeText: booleanFilter({
    'userMessage.content.payload': { $in: [null, ''] },
    'userMessage.type': USER_MESSAGE_TYPE.DEFAULT,
  }),
  // the schema of the value accepted only a key of LLM_QUERIES
  llm: { toQuery: (value) => LLM_QUERIES[value] ?? {}, type: { enum: Object.keys(LLM_QUERIES) } },
};
