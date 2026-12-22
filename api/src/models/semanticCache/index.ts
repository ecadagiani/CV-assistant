import type { HydratedDocumentFromSchema } from 'mongoose';

import mongoose from 'mongoose';

import { MODEL_SIZE } from '../../constants.ts';
import { deleteVectorDocuments } from '../../infra/redis/index.ts';
import { toolCallsSchema } from '../message/toolCallsSchema.ts';

const { Schema } = mongoose;

const SemanticCache = new Schema(
  {
    question: { type: String },
    prompt: { type: String },
    queries: [
      {
        question: { type: String },
        distance: { type: Number },
        wasUsed: { type: Boolean },
        message: { type: Schema.Types.ObjectId, ref: 'Message' },
      },
    ],
    // one per language: the chat saves only the first one, the admin adds the others, because isVerified and
    // shouldUseCache cover them all
    responses: [
      {
        language: { type: String },
        response: { type: String },
        // a hit displays the same layouts and proposes the same replies
        toolCalls: toolCallsSchema,
        // the entries that the LLM searched for: a hit hands them over to the next answers
        searchedKnowledges: [{ type: Schema.Types.ObjectId, ref: 'Knowledge' }],
      },
    ],
    model: { type: String },
    modelSize: { type: String, enum: Object.values(MODEL_SIZE) },

    // if true, the response is verified by the user
    isVerified: { type: Boolean, default: false },

    // if false, the cache will be skipped
    // (because certain questions is not cacheable, example: "explain previous message")
    shouldUseCache: { type: Boolean, default: false },

    // if shouldUseCache=false && isVerified=false, the cache has just been created and not verified by eden
    // if shouldUseCache=false && isVerified=true, the cache is verified by eden, but it cannot be used
    // if shouldUseCache=true && isVerified=true, the cache is verified by eden, and it can be used
    // if shouldUseCache=true && isVerified=false, weird case that should not happen, but will not create a bug
  },
  { timestamps: true, strict: false },
);

/** `model` is also a method of every Mongoose document: the path of the schema replaces it on a semantic cache. */
export type SemanticCacheDocument = { model?: null | string | undefined } & Omit<
  HydratedDocumentFromSchema<typeof SemanticCache>,
  'model'
>;

SemanticCache.post('findOneAndDelete', async (semanticCache: null | SemanticCacheDocument) => {
  // null when no document matched the filter
  if (semanticCache) await deleteVectorDocuments('semanticCache', semanticCache._id.toString());
});

const SemanticCacheModel = mongoose.model('SemanticCache', SemanticCache);

export default SemanticCacheModel;
