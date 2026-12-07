import type { HydratedDocumentFromSchema } from 'mongoose';

import mongoose from 'mongoose';

import { deleteVectorDocuments } from '../../infra/redis/index.ts';

const { Schema } = mongoose;

const Knowledge = new Schema(
  {
    key: { type: String, required: true, unique: true },
    text: { type: String },
  },
  { timestamps: true, strict: false },
);

export type KnowledgeDocument = HydratedDocumentFromSchema<typeof Knowledge>;

Knowledge.post('findOneAndDelete', async (knowledge: KnowledgeDocument | null) => {
  // null when no document matched the filter
  if (knowledge) await deleteVectorDocuments('knowledges', knowledge._id.toString());
});

const KnowledgeModel = mongoose.model('Knowledge', Knowledge);

export default KnowledgeModel;
