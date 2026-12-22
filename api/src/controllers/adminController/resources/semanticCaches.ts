import type {
  AdminSemanticCacheInput,
  AdminSemanticCacheQuery,
  AdminSemanticCacheResponse,
} from '@cv-assistant/contract/admin.ts';

import { z } from 'zod';

import type { AdminDocument, AdminResource } from './types.ts';

import SemanticCacheModel from '../../../models/semanticCache/index.ts';
import { updateSemanticCacheEmbedding } from '../../llmController/semanticCache/index.ts';
import { matches, objectId } from '../requestSchemas/index.ts';
import { DATE_FILTERS, readString } from './shared.ts';

const query = matches<AdminSemanticCacheQuery>()(
  z.strictObject({
    _id: objectId.optional(),
    distance: z.number().optional(),
    message: objectId.optional(),
    question: z.string().optional(),
    wasUsed: z.boolean().optional(),
  }),
);

const response = matches<AdminSemanticCacheResponse>()(
  z.strictObject({
    _id: objectId.optional(),
    language: z.string().optional(),
    response: z.string().optional(),
    searchedKnowledges: z.array(objectId).optional(),
    toolCalls: z.array(z.strictObject({ input: z.unknown().optional(), name: z.string().optional() })).optional(),
  }),
);

/** Embeds the question again when it changed: the cache is found by the vector of its question. */
async function embedQuestion(doc: AdminDocument): Promise<void> {
  if (!doc.isModified('question')) return;
  await updateSemanticCacheEmbedding(String(doc._id), readString(doc, 'question'));
}

/** Created by the chat: the admin verifies, corrects or disables an answer. */
export const semanticCaches: AdminResource = {
  beforeSave: embedQuestion,
  defaultSort: { by: 'createdAt', direction: 'desc' },
  filters: {
    _id: 'id',
    isVerified: 'boolean',
    model: 'text',
    prompt: 'text',
    question: 'text',
    'responses.response': 'text',
    shouldUseCache: 'boolean',
    ...DATE_FILTERS,
  },
  // responses: the list shows an example of answer
  listFields: ['question', 'responses', 'isVerified', 'shouldUseCache', 'createdAt', 'updatedAt'],
  model: SemanticCacheModel,
  name: 'semantic-caches',
  remove: true,
  updateBody: matches<AdminSemanticCacheInput>()(
    z.strictObject({
      isVerified: z.boolean(),
      queries: z.array(query),
      question: z.string(),
      responses: z.array(response),
      shouldUseCache: z.boolean(),
    }),
  ),
};
