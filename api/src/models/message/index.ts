import type { Types } from 'mongoose';

import mongoose from 'mongoose';

import type { SchemaFields } from '../schemaFields.ts';
import type { Message, MessageDocument } from './types.ts';

import { MODEL_SIZE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants.ts';
import { toolCallsSchema } from './toolCallsSchema.ts';

export type { Message, MessageDocument, StoredButton, StoredResponse } from './types.ts';

const { Schema } = mongoose;

// a schema of its own, because Mongoose gives an empty object for nested fields that were never stored
const inputSchema = new Schema(
  {
    type: { type: String },
    data: {
      email: { type: String },
      name: { type: String },
      body: { type: String },
    },
    refusedField: { type: String },
  },
  // `data` is given back even when it is empty: the page reads it
  { _id: false, minimize: false },
);

const messageSchema = new Schema<Message>(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'Conversation' },

    // what the visitor sent
    userMessage: {
      type: { type: String, enum: Object.values(USER_MESSAGE_TYPE) },
      content: {
        // of a question
        text: { type: String },
        payload: { type: String },
        // of the contact form
        email: { type: String },
        name: { type: String },
        body: { type: String },
      },
      language: { type: String },
    },
    receivedAt: { type: Date, default: Date.now },

    // how the chat understood it
    questionId: { type: String },
    intent: {
      displayName: { type: String },
      isFallback: { type: Boolean },
    },
    parameters: { type: Object },
    detectedLanguage: { type: String },
    isDifferentLanguage: { type: Boolean },
    isSupportedLanguage: { type: Boolean },
    isInitiate: { type: Boolean },
    isNewUser: { type: Boolean },
    isNewConversation: { type: Boolean },
    isLongTimeNoSee: { type: Boolean },
    error: {
      name: { type: String },
      message: { type: String },
      stack: { type: String },
    },

    // what it answered
    responseId: { type: String },
    responses: [
      {
        type: { type: String, enum: Object.values(RESPONSE_TYPE) },
        content: { type: Schema.Types.Mixed },
      },
    ],
    buttons: [
      {
        text: {
          en: { type: String },
          fr: { type: String },
        },
        payload: { type: String },
      },
    ],
    input: { type: inputSchema },
    language: { type: String },
    languageSource: { type: String },
    repliedAt: { type: Date },

    // how the LLM or the semantic cache answered
    generated: { type: Boolean },
    model: { type: String },
    modelSize: { type: String, enum: Object.values(MODEL_SIZE) },
    tokens: {
      embedding: { type: Number },
      completion: { type: Number },
    },
    knowledges: [{ type: Schema.Types.ObjectId, ref: 'Knowledge' }],
    toolCalls: toolCallsSchema,
    semanticCache: { type: Schema.Types.ObjectId, ref: 'SemanticCache' },
    semanticCacheCreated: { type: Boolean },
  } satisfies SchemaFields<Message>,
  { timestamps: true },
);

messageSchema.index({
  conversation: 1,
  responseId: 1,
  semanticCacheCreated: 1,
  generated: 1,
  createdAt: 1,
  updatedAt: 1,
});

messageSchema.post('findOneAndDelete', async (message: MessageDocument | null) => {
  if (!message) return;
  // by its name: importing the Conversation model would be a cycle. The nightly clean deletes the conversations by their
  // last update, which a deletion is not
  await mongoose
    .model('Conversation')
    .updateOne({ _id: message.conversation }, { $pull: { messages: message._id } }, { timestamps: false });
  await unsetSemanticCacheMessages([message._id]);
});

/** Removes these messages from the queries of the semantic caches. The queries stay. */
export async function unsetSemanticCacheMessages(messageIds: Types.ObjectId[]): Promise<void> {
  if (messageIds.length === 0) return;
  // through the collection: the SemanticCache model would load Redis with every message, and it would change `updatedAt`
  await mongoose.connection
    .collection('semanticcaches')
    .updateMany(
      { 'queries.message': { $in: messageIds } },
      { $unset: { 'queries.$[query].message': '' } },
      { arrayFilters: [{ 'query.message': { $in: messageIds } }] },
    );
}

export const MessageModel = mongoose.model('Message', messageSchema);
