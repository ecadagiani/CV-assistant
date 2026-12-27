import type { InputType, ResponseType, UserMessageType } from '@cv-assistant/contract/constants.ts';
import type { LanguageSource } from '@cv-assistant/contract/payloads.ts';
import type { HydratedDocument, Types } from 'mongoose';

import type { ModelSize } from '../../constants.ts';

/** A response of the chatbot. Nothing checks its content. */
export type StoredResponse = {
  _id?: Types.ObjectId | undefined;
  content?: unknown;
  type?: ResponseType | undefined;
};

export type StoredButton = {
  _id?: Types.ObjectId | undefined;
  payload?: string | undefined;
  text?: { en?: string | undefined; fr?: string | undefined } | undefined;
};

/**
 * One exchange of a conversation: what the visitor sent, how the chat understood it, and what it answered. Almost every
 * field is optional, because the steps of the chat fill them one after the other.
 *
 * Written by hand: a type inferred from the schema would let every optional field be null. TypeScript refuses a field that
 * only one of the two has, but does not compare what is inside a field: keep that in line.
 */
export type Message = {
  buttons: StoredButton[];
  conversation?: Types.ObjectId | undefined;
  createdAt: Date;
  /**
   * Null when no language was found, as in a text too short to tell, or when Dialogflow failed and the site does not
   * speak it.
   */
  detectedLanguage?: null | string | undefined;
  error?: { message?: string | undefined; name?: string | undefined; stack?: string | undefined } | undefined;
  /**
   * Whether the LLM wrote the answer. With `semanticCacheCreated`, the question was new and its answer is now cached.
   * With `semanticCache` alone, the question had a cache that could not serve: not approved, or not in this language.
   */
  generated?: boolean | undefined;
  input?:
    | {
        data?: { body?: string | undefined; email?: string | undefined; name?: string | undefined } | undefined;
        refusedField?: 'email' | undefined;
        type?: InputType | undefined;
      }
    | null
    | undefined;
  /** From Dialogflow, whose fields can be null, or named by the chat itself. */
  intent?: { displayName?: null | string | undefined; isFallback?: boolean | null | undefined } | undefined;
  isDifferentLanguage?: boolean | undefined;
  isInitiate?: boolean | undefined;
  isLongTimeNoSee?: boolean | undefined;
  isNewConversation?: boolean | undefined;
  isNewUser?: boolean | undefined;
  isSupportedLanguage?: boolean | undefined;
  /**
   * What the LLM read to answer this question: the entries it searched for, then those found for the question, the
   * closest first. Kept when no answer followed.
   */
  knowledges: Types.ObjectId[];
  /** The language of the answer. */
  language?: string | undefined;
  /** What changed the language of the answer, when it is not the one of the question. */
  languageSource?: LanguageSource | undefined;
  /** The model that wrote the answer, or that the search of the semantic cache used. */
  model?: null | string | undefined;
  /** Null when copied from a semantic cache saved without it. */
  modelSize?: ModelSize | null | undefined;
  /** What Dialogflow extracted from the text of the visitor. */
  parameters?: null | Record<string, unknown> | undefined;
  questionId?: string | undefined;
  receivedAt: Date;
  repliedAt?: Date | undefined;
  responseId?: string | undefined;
  responses: StoredResponse[];
  semanticCache?: Types.ObjectId | undefined;
  semanticCacheCreated?: boolean | undefined;
  tokens?: { completion?: number | undefined; embedding?: number | undefined } | undefined;
  /** The calls of the LLM, in order, with an input that its tool accepted. A cached answer keeps those it had. */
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

/** On a message, the `model` field replaces the method of the same name that every Mongoose document has. */
export type MessageDocument = Omit<HydratedDocument<Message>, 'model'> & Pick<Message, 'model'>;
