import type { HydratedDocument, MergeType, Model, Types } from 'mongoose';

import mongoose from 'mongoose';

import type { MessageDocument } from './message/index.ts';
import type { SchemaFields } from './schemaFields.ts';
import type { UserDocument } from './user.ts';

import { MessageModel, unsetSemanticCacheMessages } from './message/index.ts';
import { UserModel } from './user.ts';

const { Schema } = mongoose;

/** Written by hand: a type inferred from the schema would let every optional field be null. */
export type Conversation = {
  createdAt: Date;
  ip?:
    | {
        address?: string | undefined;
        /** Null, like the country and the region, when the IP lookup found nothing. */
        city?: null | string | undefined;
        country?: null | string | undefined;
        region?: null | string | undefined;
      }
    | undefined;
  language?: string | undefined;
  messages: Types.ObjectId[];
  /** The `o` query parameter of the page the visitor came with. */
  origin?: string | undefined;
  updatedAt: Date;
  user?: Types.ObjectId | undefined;
  userAgent?: string | undefined;
};

export type ConversationDocument = HydratedDocument<Conversation>;

/** The user is typed as present: the site always creates a conversation for a user. */
type PopulatedPaths = {
  messages: MessageDocument[];
  user: { conversations: ConversationDocument[] } & Omit<UserDocument, 'conversations'>;
};

/** A conversation with its messages, its user, and the conversations of its user. */
export type PopulatedConversation = MergeType<ConversationDocument, PopulatedPaths>;

type ConversationModel = {
  findByIdWithPopulate: (id: string | Types.ObjectId) => Promise<null | PopulatedConversation>;
} & Model<Conversation>;

const conversationSchema = new Schema<Conversation, ConversationModel>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    messages: [{ type: Schema.Types.ObjectId, ref: 'Message' }],
    origin: { type: String },
    ip: {
      address: { type: String },
      country: { type: String },
      region: { type: String },
      city: { type: String },
    },
    userAgent: { type: String },
    language: { type: String },
  } satisfies SchemaFields<Conversation>,
  { timestamps: true },
);

conversationSchema.index({ user: 1, createdAt: 1, updatedAt: 1 });

conversationSchema.post('findOneAndDelete', async (conversation: ConversationDocument | null) => {
  if (!conversation) return;
  await MessageModel.deleteMany({ _id: { $in: conversation.messages } });
  await unsetSemanticCacheMessages(conversation.messages);
  // the nightly clean deletes the users by their last update, which a deletion is not
  await UserModel.updateOne(
    { _id: conversation.user },
    { $pull: { conversations: conversation._id } },
    { timestamps: false },
  );
});

export const ConversationModel = mongoose.model<Conversation, ConversationModel>('Conversation', conversationSchema);

ConversationModel.findByIdWithPopulate = (id) => {
  const oldestFirst = { sort: { createdAt: 'asc' } };
  return ConversationModel.findById(id)
    .populate<PopulatedPaths>([
      { path: 'messages', options: oldestFirst },
      { path: 'user', populate: { path: 'conversations', options: oldestFirst } },
    ])
    .exec();
};
