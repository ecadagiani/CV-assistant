import type { HydratedDocument, Types } from 'mongoose';

import BPromise from 'bluebird';
import mongoose from 'mongoose';

const { Schema } = mongoose;

export interface User {
  conversations: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<User>;

const User = new Schema<User>(
  {
    conversations: [{ type: Schema.Types.ObjectId, ref: 'Conversation' }],
  },
  { timestamps: true },
);

User.index({ createdAt: 1, updatedAt: 1 });

User.post('findOneAndDelete', async (user: null | UserDocument) => {
  if (user?.conversations && user.conversations.length > 0) {
    await BPromise.map(user.conversations, async (conversation) => {
      // by its name: importing the Conversation model here would be an import cycle
      await mongoose.model('Conversation').findOneAndDelete({ _id: conversation._id });
    });
  }
});

const UserModel = mongoose.model('User', User);

export default UserModel;
