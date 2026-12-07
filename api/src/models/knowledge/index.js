import mongoose from 'mongoose';

import { deleteVectorDocuments } from '../../infra/redis/index.js';

const { Schema } = mongoose;

const Knowledge = new Schema(
  {
    key: { type: String, required: true, unique: true },
    text: { type: String },
  },
  { timestamps: true, strict: false },
);

Knowledge.post('findOneAndDelete', async (knowledge) => {
  await deleteVectorDocuments('knowledges', knowledge._id.toString());
});

const KnowledgeModel = mongoose.model('Knowledge', Knowledge);

export default KnowledgeModel;
