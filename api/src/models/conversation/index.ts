import type { HydratedDocument, MergeType, Model, QueryFilter, Types } from 'mongoose';

import mongoose from 'mongoose';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { MessageDocument } from '../message/index.ts';
import type { UserDocument } from '../user/index.ts';

import Message, { unsetSemanticCacheMessages } from '../message/index.ts';

const { Schema } = mongoose;

/** Written by hand: the schema below must follow it, nothing checks one against the other. */
export type Conversation = {
  createdAt: Date;
  ip?:
    | {
        address?: string | undefined;
        /** Null, as the country and the region, when the IP lookup found nothing. */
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

type ConversationMethods = {
  /**
   * The messages found by the two methods below, kept until the conversation gets a new message.
   * Not a method: declared here to be on the document type without being a path of the schema.
   */
  // eslint-disable-next-line @typescript-eslint/naming-convention -- a property of the document object, never saved
  _cache?:
    | {
        lastMessageNotEmpty?: MessageDocument | null | undefined;
        messagesLength?: number | undefined;
        previousMessagesNotEmpty?: MessageDocument[] | null | undefined;
      }
    | undefined;
  /** The last message with a response, other than the current one (null to exclude none). */
  findLastMessageNotEmpty: (currentMessageId: null | Types.ObjectId) => Promise<MessageDocument | null | undefined>;
  /** The messages with a response, other than the current one, oldest first. Null when there is none. */
  findPreviousMessagesNotEmpty: (
    currentMessageId: null | Types.ObjectId,
  ) => Promise<MessageDocument[] | null | undefined>;
  /** Loads the messages, the user and the conversations of the user, in place. */
  populateAll: () => Promise<void>;
};

export type ConversationDocument = HydratedDocument<Conversation, ConversationMethods>;

/**
 * What the paths of a conversation hold once populated. The user is taken as present: the chat and the
 * start route load a conversation through its user.
 */
type PopulatedPaths = {
  messages: MessageDocument[];
  user: { conversations: ConversationDocument[] } & Omit<UserDocument, 'conversations'>;
};

/** A conversation with its messages, its user, and the conversations of its user. */
export type PopulatedConversation = MergeType<ConversationDocument, PopulatedPaths>;

type ConversationModel = {
  findByIdWithPopulate: (id: string | Types.ObjectId) => Promise<null | PopulatedConversation>;
  findOneWithPopulate: (filter: QueryFilter<Conversation>) => Promise<null | PopulatedConversation>;
  findWithPopulate: (filter: QueryFilter<Conversation>) => Promise<PopulatedConversation[]>;
} & Model<Conversation, object, ConversationMethods>;

const Conversation = new Schema<Conversation, ConversationModel, ConversationMethods>(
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
  },
  { timestamps: true, strict: false },
);

Conversation.index({ user: 1, createdAt: 1, updatedAt: 1 });

async function findLastMessageNotEmpty(
  this: ConversationDocument,
  currentMessageId: null | Types.ObjectId,
): Promise<MessageDocument | null | undefined> {
  this._cache ??= {};

  if (this._cache.messagesLength !== this.messages.length) {
    const messages = await Message.find({
      conversation: this._id,
      _id: { $ne: currentMessageId },
      responseId: { $ne: RESPONSE_ID.R_EMPTY },
    })
      .sort({ createdAt: 'desc' })
      .limit(1);

    this._cache.messagesLength = this.messages.length;
    this._cache.lastMessageNotEmpty = messages[0] ?? null;
  }
  return this._cache.lastMessageNotEmpty;
}
Conversation.methods.findLastMessageNotEmpty = findLastMessageNotEmpty;

async function findPreviousMessagesNotEmpty(
  this: ConversationDocument,
  currentMessageId: null | Types.ObjectId,
): Promise<MessageDocument[] | null | undefined> {
  this._cache ??= {};

  if (this._cache.messagesLength !== this.messages.length) {
    const messages = await Message.find({
      conversation: this._id,
      _id: { $ne: currentMessageId },
      responseId: { $ne: RESPONSE_ID.R_EMPTY },
    }).sort({ createdAt: 'asc' });

    this._cache.messagesLength = this.messages.length;
    if (messages.length > 0) this._cache.previousMessagesNotEmpty = messages;
    else this._cache.previousMessagesNotEmpty = null;
  }
  return this._cache.previousMessagesNotEmpty;
}
Conversation.methods.findPreviousMessagesNotEmpty = findPreviousMessagesNotEmpty;

Conversation.post('findOneAndDelete', async (conversation: ConversationDocument | null) => {
  if (!conversation) return;
  if (conversation.messages.length > 0) {
    await Message.deleteMany({ _id: { $in: conversation.messages } });
    await unsetSemanticCacheMessages(conversation.messages);
  }
  // by its name: the User model reaches this one through its own hook. Without timestamps, as for a message
  if (conversation.user) {
    await mongoose
      .model('User')
      .updateOne({ _id: conversation.user }, { $pull: { conversations: conversation._id } }, { timestamps: false });
  }
});

async function populateAll(this: ConversationDocument): Promise<void> {
  await this.populate({ path: 'messages', options: { sort: { createdAt: 'asc' } } });
  await this.populate({
    path: 'user',
    populate: {
      path: 'conversations',
      options: { sort: { createdAt: 'asc' } },
    },
  });
}

Conversation.methods.populateAll = populateAll;

const ConversationModel = mongoose.model<Conversation, ConversationModel>('Conversation', Conversation);

const POPULATED_PATHS = [
  { path: 'messages', options: { sort: { createdAt: 'asc' } } },
  { path: 'user', populate: { path: 'conversations', options: { sort: { createdAt: 'asc' } } } },
];

ConversationModel.findByIdWithPopulate = async (id) =>
  ConversationModel.findById(id).populate<PopulatedPaths>(POPULATED_PATHS).exec();

ConversationModel.findWithPopulate = async (filter) =>
  ConversationModel.find(filter).populate<PopulatedPaths>(POPULATED_PATHS).exec();

ConversationModel.findOneWithPopulate = async (filter) =>
  ConversationModel.findOne(filter).populate<PopulatedPaths>(POPULATED_PATHS).exec();

export default ConversationModel;
