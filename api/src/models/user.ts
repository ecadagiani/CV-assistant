import type { HydratedDocument, InferSchemaType } from 'mongoose';

import mongoose from 'mongoose';

import { mapAsync } from '../utils/promise.ts';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    conversations: [{ type: Schema.Types.ObjectId, ref: 'Conversation' }],
  },
  { timestamps: true },
);

export type UserDocument = HydratedDocument<InferSchemaType<typeof userSchema>>;

userSchema.index({ createdAt: 1, updatedAt: 1 });

// The LLM limiters of the user stay: the monthly budget and the quota of the IP are read from them.
userSchema.post('findOneAndDelete', async (user: null | UserDocument) => {
  // by its name: importing the Conversation model would be a cycle
  const conversations = mongoose.model('Conversation');
  // not deleteMany, which skips the delete hook of the conversations
  await mapAsync(user?.conversations ?? [], (id) => conversations.findOneAndDelete({ _id: id }));
});

export const UserModel = mongoose.model('User', userSchema);
