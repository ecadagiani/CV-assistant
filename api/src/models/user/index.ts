import type { HydratedDocument, Types } from 'mongoose';

import mongoose from 'mongoose';

import { mapAsync } from '../../utils/promise/index.ts';

const { Schema } = mongoose;

export type User = {
  conversations: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
};

export type UserDocument = HydratedDocument<User>;

const User = new Schema<User>(
  {
    conversations: [{ type: Schema.Types.ObjectId, ref: 'Conversation' }],
  },
  { timestamps: true },
);

User.index({ createdAt: 1, updatedAt: 1 });

// keeps the LLM limiters of the user: they hold the month's usage (the global budget sums it) and the quota of its IP
User.post('findOneAndDelete', async (user: null | UserDocument) => {
  if (user?.conversations && user.conversations.length > 0) {
    await mapAsync(user.conversations, async (conversation) => {
      // by its name: importing the Conversation model here would be an import cycle
      await mongoose.model('Conversation').findOneAndDelete({ _id: conversation._id });
    });
  }
});

const UserModel = mongoose.model('User', User);

export default UserModel;
