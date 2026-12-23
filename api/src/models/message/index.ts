import type { InputType, ResponseType, UserMessageType } from '@cv-assistant/contract/constants.ts';
import type { LanguageSource } from '@cv-assistant/contract/payloads.ts';
import type { HydratedDocument, Types } from 'mongoose';

import mongoose from 'mongoose';

import type { ModelSize } from '../../constants.ts';

import { MODEL_SIZE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants.ts';
import { toolCallsSchema } from './toolCallsSchema.ts';

const { Schema } = mongoose;

/** A response of the chatbot, as stored: its content is checked by nothing. */
export type StoredResponse = {
  _id?: Types.ObjectId | undefined;
  content?: unknown;
  noDelay?: boolean | undefined;
  type?: ResponseType | undefined;
};

export type StoredButton = {
  _id?: Types.ObjectId | undefined;
  payload?: string | undefined;
  text?: { en?: string | undefined; fr?: string | undefined } | undefined;
};

/**
 * One exchange of a conversation: what the visitor sent, how the chat understood it, and what it answered.
 * The middlewares of the chat fill it step by step, which is why almost every field is optional.
 * Written by hand: the schema below must follow it, nothing checks one against the other.
 */
export type Message = {
  buttons: StoredButton[];
  conversation?: Types.ObjectId | undefined;
  createdAt: Date;
  /** Null when the text is too short to tell its language. */
  detectedLanguage?: null | string | undefined;
  error?: { message?: string | undefined; name?: string | undefined; stack?: string | undefined } | undefined;
  /** Whether the LLM generated the response. With `semanticCache` and `semanticCacheCreated`: see the schema. */
  generated?: boolean | undefined;
  input?:
    | {
        data?: { body?: string | undefined; email?: string | undefined; name?: string | undefined } | undefined;
        refusedField?: 'email' | undefined;
        type?: InputType | undefined;
      }
    | null
    | undefined;
  /** The intent of Dialogflow, whose fields can be null, or a static intent. */
  intent?: { displayName?: null | string | undefined; isFallback?: boolean | null | undefined } | undefined;
  isDifferentLanguage?: boolean | undefined;
  isInitiate?: boolean | undefined;
  isLongTimeNoSee?: boolean | undefined;
  isNewConversation?: boolean | undefined;
  isNewUser?: boolean | undefined;
  isSupportedLanguage?: boolean | undefined;
  /**
   * The knowledge entries of a question that reached the LLM step: those the LLM searched for (search_knowledge), then
   * those retrieved for the question, the closest first. Kept even when no answer followed (timeout, error).
   */
  knowledges: Types.ObjectId[];
  /** The one of the answer: `userMessage.language`, or the one of the conversation, unless `languageSource` gave another. */
  language?: string | undefined;
  languageSource?: LanguageSource | undefined;
  /** The model that generated the response, or that the semantic cache search used. */
  model?: null | string | undefined;
  /** Null when it is copied from a semantic cache saved without it. */
  modelSize?: ModelSize | null | undefined;
  /** The parameters Dialogflow extracted from the visitor message. */
  parameters?: null | Record<string, unknown> | undefined;
  questionId?: string | undefined;
  /** When the server received the message. */
  receivedAt: Date;
  /** When the server replied. */
  repliedAt?: Date | undefined;
  responseId?: string | undefined;
  responses: StoredResponse[];
  semanticCache?: Types.ObjectId | undefined;
  semanticCacheCreated?: boolean | undefined;
  tokens?: { completion?: number | undefined; embedding?: number | undefined } | undefined;
  /**
   * The tools the LLM called for its answer, in order: what its layouts and its replies are read from. Their input
   * passed the schema of the tool. An answer from the semantic cache has those of the answer cached.
   */
  toolCalls: { input?: unknown; name?: string | undefined }[];
  updatedAt: Date;
  userMessage?:
    | {
        content?:
          | {
              body?: string | undefined;
              email?: string | undefined;
              name?: string | undefined;
              payload?: string | undefined;
              text?: string | undefined;
            }
          | undefined;
        language?: string | undefined;
        type?: undefined | UserMessageType;
      }
    | undefined;
};

/** `model` is also a method of every Mongoose document: the path of the schema replaces it on a message. */
export type MessageDocument = Omit<HydratedDocument<Message>, 'model'> & Pick<Message, 'model'>;

const Message = new Schema<Message>(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'Conversation' },

    // user message fields
    userMessage: {
      type: { type: String, enum: Object.values(USER_MESSAGE_TYPE) },
      content: {
        // type: DEFAULT
        text: { type: String },
        payload: { type: String },

        // type: CONTACT_SIMPLE_SEND
        email: { type: String },
        name: { type: String },
        body: { type: String },
      },
      language: { type: String },
    },

    // process fields
    intent: {
      displayName: { type: String },
      isFallback: { type: Boolean },
    },
    parameters: { type: Object },
    language: { type: String },
    languageSource: { type: String },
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

    // stats fields
    questionId: { type: String },
    responseId: { type: String },
    receivedAt: { type: Date, default: Date.now }, // when the message is received by the server
    repliedAt: { type: Date }, // when the message is replied by the server

    // llm fields
    model: { type: String }, // model used to generate the response, or used by the semanticCache find
    modelSize: { type: String, enum: Object.values(MODEL_SIZE) },
    tokens: {
      embedding: { type: Number },
      completion: { type: Number },
    },
    // only the entries of its own question: those of the previous answers, also in the prompt, stay on their messages
    knowledges: [{ type: Schema.Types.ObjectId, ref: 'Knowledge' }],
    toolCalls: toolCallsSchema,
    semanticCache: { type: Schema.Types.ObjectId, ref: 'SemanticCache' },
    semanticCacheCreated: { type: Boolean },
    generated: { type: Boolean },
    // if generated=true && semanticCacheCreated=true, this is a new question, with a new response saved in semanticCache
    // if generated=true && semanticCache && semanticCacheCreated=false, this is NOT a question, but semanticCache have shouldUseCache===false,
    // or no response in the language of the question
    // if generated=false && semanticCache && semanticCacheCreated=false, this is NOT a question, with a usable cache
    // generated=false && semanticCacheCreated=true, CANNOT be possible
    // !semanticCache && semanticCacheCreated=true, CANNOT be possible

    // responses fields
    responses: [
      {
        type: { type: String, enum: Object.values(RESPONSE_TYPE) },
        content: { type: Schema.Types.Mixed }, // string or object or array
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
    input: {
      type: { type: String },
      data: {
        // type: CONTACT_SIMPLE
        email: { type: String },
        name: { type: String },
        body: { type: String },
      },
      refusedField: { type: String },
    },
  },
  { timestamps: true, strict: false },
);

Message.index({
  conversation: 1,
  responseId: 1,
  semanticCacheCreated: 1,
  generated: 1,
  createdAt: 1,
  updatedAt: 1,
});

/**
 * Unsets the reference to these messages in the queries of the semantic caches, keeping the queries. Through
 * the collection, which keeps `updatedAt`: importing the SemanticCache model here would load Redis with every
 * message, and a model taken by its name throws where nothing imported it, as in a script.
 */
export async function unsetSemanticCacheMessages(messageIds: Types.ObjectId[]): Promise<void> {
  if (messageIds.length === 0) return;
  await mongoose.connection
    .collection('semanticcaches')
    .updateMany(
      { 'queries.message': { $in: messageIds } },
      { $unset: { 'queries.$[query].message': '' } },
      { arrayFilters: [{ 'query.message': { $in: messageIds } }] },
    );
}

Message.post('findOneAndDelete', async (message: MessageDocument | null) => {
  if (!message) return;
  // by its name: the Conversation model imports this one. Without timestamps: removing a reference is not an
  // activity of the conversation, and the nightly clean reads updatedAt to find the old ones
  if (message.conversation) {
    await mongoose
      .model('Conversation')
      .updateOne({ _id: message.conversation }, { $pull: { messages: message._id } }, { timestamps: false });
  }
  await unsetSemanticCacheMessages([message._id]);
});

const MessageModel = mongoose.model('Message', Message);

export default MessageModel;
