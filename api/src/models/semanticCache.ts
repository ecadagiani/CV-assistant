import type { HydratedDocumentFromSchema } from 'mongoose';

import mongoose from 'mongoose';

import { MODEL_SIZE } from '../constants.ts';
import { deleteVectorDocuments } from '../infra/redis/vectorDocuments.ts';
import { toolCallsSchema } from './message/toolCallsSchema.ts';

const { Schema } = mongoose;

const semanticCacheSchema = new Schema(
  {
    question: { type: String },
    prompt: { type: String },
    // the question above, then the close ones asked since
    queries: [
      {
        question: { type: String },
        distance: { type: Number },
        wasUsed: { type: Boolean },
        message: { type: Schema.Types.ObjectId, ref: 'Message' },
      },
    ],
    // One per language. The chat saves only the first: the approval below covers them all, so the admin adds the others.
    responses: [
      {
        language: { type: String },
        response: { type: String },
        toolCalls: toolCallsSchema,
        searchedKnowledges: [{ type: Schema.Types.ObjectId, ref: 'Knowledge' }],
      },
    ],
    model: { type: String },
    modelSize: { type: String, enum: Object.values(MODEL_SIZE) },

    // Both are set in the admin, after a review. An answer that depends on the previous ones ("explain that again") is
    // verified too, but never used.
    isVerified: { type: Boolean, default: false },
    shouldUseCache: { type: Boolean, default: false },
  },
  { timestamps: true, strict: false },
);

/** `model` is also a method of every Mongoose document: the path of the schema replaces it on a semantic cache. */
export type SemanticCacheDocument = { model?: null | string | undefined } & Omit<
  HydratedDocumentFromSchema<typeof semanticCacheSchema>,
  'model'
>;

semanticCacheSchema.post('findOneAndDelete', async (semanticCache: null | SemanticCacheDocument) => {
  if (semanticCache) await deleteVectorDocuments('semanticCache', semanticCache._id.toString());
});

export const SemanticCacheModel = mongoose.model('SemanticCache', semanticCacheSchema);
