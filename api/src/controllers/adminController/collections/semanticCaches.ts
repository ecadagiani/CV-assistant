import type {
  AdminSemanticCacheInput,
  AdminSemanticCacheQuery,
  AdminSemanticCacheResponse,
} from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';
import { z } from 'zod';

import type { AdminCollection, AdminDocument } from './types.ts';

import { SemanticCacheModel } from '../../../models/semanticCache.ts';
import { updateSemanticCacheEmbedding } from '../../llmController/semanticCache.ts';
import { objectId } from '../requestSchemas/index.ts';
import { DATE_FILTERS, readString } from './shared.ts';

const querySchema = matches<AdminSemanticCacheQuery>()(
  z.strictObject({
    _id: objectId.optional(),
    distance: z.number().optional(),
    message: objectId.optional(),
    question: z.string().optional(),
    wasUsed: z.boolean().optional(),
  }),
);

const responseSchema = matches<AdminSemanticCacheResponse>()(
  z.strictObject({
    _id: objectId.optional(),
    language: z.string().optional(),
    response: z.string().optional(),
    searchedKnowledges: z.array(objectId).optional(),
    toolCalls: z.array(z.strictObject({ input: z.unknown().optional(), name: z.string().optional() })).optional(),
  }),
);

/** Created by the chat: the admin verifies, corrects or disables an answer. */
export const semanticCaches: AdminCollection = {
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
  listFields: ['question', 'responses', 'isVerified', 'shouldUseCache', 'createdAt', 'updatedAt'],
  model: SemanticCacheModel,
  name: 'semantic-caches',
  updateBodySchema: matches<AdminSemanticCacheInput>()(
    z.strictObject({
      isVerified: z.boolean(),
      queries: z.array(querySchema),
      question: z.string(),
      responses: z.array(responseSchema),
      shouldUseCache: z.boolean(),
    }),
  ),
};

/** The chat finds a cache by the embedding of its question. */
async function embedQuestion(doc: AdminDocument): Promise<void> {
  if (doc.isModified('question')) await updateSemanticCacheEmbedding(String(doc._id), readString(doc, 'question'));
}
