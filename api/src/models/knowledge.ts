import type { HydratedDocumentFromSchema } from 'mongoose';

import mongoose from 'mongoose';

import { deleteVectorDocuments } from '../infra/redis/vectorDocuments.ts';

const knowledgeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    text: { type: String },
  },
  { timestamps: true, strict: false },
);

export type KnowledgeDocument = HydratedDocumentFromSchema<typeof knowledgeSchema>;

knowledgeSchema.post('findOneAndDelete', async (knowledge: KnowledgeDocument | null) => {
  if (knowledge) await deleteVectorDocuments('knowledges', knowledge._id.toString());
});

export const KnowledgeModel = mongoose.model('Knowledge', knowledgeSchema);
