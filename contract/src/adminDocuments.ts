/**
 * The documents of the admin routes, as JSON: a date is an ISO string, a MongoDB id a string. admin.ts
 * exports them again: import them from there.
 *
 * Every field but `_id` is optional: an old document may lack any field, or hold one that is not here, and a
 * list item carries only the fields of the list. A value stored with a type enum (type, responseId,
 * modelSize...) is a plain string: nothing checked it against today's values.
 */

/** Fields of every document: its id and the timestamps of Mongoose. */
type AdminBaseDocument = {
  _id: string;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
};

export type AdminBan = {
  active?: boolean | undefined;
  /** Null for a ban that never expires. */
  expiresAt?: null | string | undefined;
  reason?: string | undefined;
  type?: string | undefined;
  value?: string | undefined;
} & AdminBaseDocument;

export type AdminConversation = {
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
  messages?: string[] | undefined;
  /** The `o` query parameter of the page the visitor came with. */
  origin?: string | undefined;
  user?: string | undefined;
  userAgent?: string | undefined;
} & AdminBaseDocument;

export type AdminKnowledge = {
  key?: string | undefined;
  text?: string | undefined;
} & AdminBaseDocument;

export type AdminLlmLimiter = {
  ipAddress?: string | undefined;
  largeModelCount?: number | undefined;
  largeModelLimit?: number | undefined;
  slimModelCount?: number | undefined;
  slimModelLimit?: number | undefined;
  user?: string | undefined;
} & AdminBaseDocument;

export type AdminMessage = {
  buttons?:
    | {
        _id?: string | undefined;
        payload?: string | undefined;
        text?: { en?: string | undefined; fr?: string | undefined } | undefined;
      }[]
    | undefined;
  conversation?: string | undefined;
  detectedLanguage?: null | string | undefined;
  error?: { message?: string | undefined; name?: string | undefined; stack?: string | undefined } | undefined;
  generated?: boolean | undefined;
  input?:
    | {
        data?: { body?: string | undefined; email?: string | undefined; name?: string | undefined } | undefined;
        refusedField?: string | undefined;
        type?: string | undefined;
      }
    | null
    | undefined;
  intent?: { displayName?: null | string | undefined; isFallback?: boolean | null | undefined } | undefined;
  isDifferentLanguage?: boolean | undefined;
  isInitiate?: boolean | undefined;
  isLongTimeNoSee?: boolean | undefined;
  isNewConversation?: boolean | undefined;
  isNewUser?: boolean | undefined;
  isSupportedLanguage?: boolean | undefined;
  /**
   * The knowledge entries of a question that reached the LLM step: those the LLM searched for, then those retrieved for
   * the question, the closest first.
   */
  knowledges?: string[] | undefined;
  language?: string | undefined;
  languageSource?: string | undefined;
  model?: null | string | undefined;
  modelSize?: null | string | undefined;
  parameters?: null | Record<string, unknown> | undefined;
  questionId?: string | undefined;
  receivedAt?: string | undefined;
  repliedAt?: string | undefined;
  responseId?: string | undefined;
  /** `content` depends on `type`: a string, an object or an array. */
  responses?:
    | {
        _id?: string | undefined;
        content?: unknown;
        noDelay?: boolean | undefined;
        type?: string | undefined;
      }[]
    | undefined;
  semanticCache?: string | undefined;
  semanticCacheCreated?: boolean | undefined;
  tokens?: { completion?: number | undefined; embedding?: number | undefined } | undefined;
  /** The tools the LLM called for its answer, or for the cached answer that it repeats, in order. */
  toolCalls?: AdminToolCall[] | undefined;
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
        type?: string | undefined;
      }
    | undefined;
} & AdminBaseDocument;

/** A tool that the LLM called: the shape of `input` depends on the tool. */
export type AdminToolCall = { input?: unknown; name?: string | undefined };

export type AdminSemanticCacheQuery = {
  _id?: string | undefined;
  distance?: number | undefined;
  /** The message that asked it. */
  message?: string | undefined;
  question?: string | undefined;
  wasUsed?: boolean | undefined;
};

/** The answer in one language, with what a hit gives again beside the text. */
export type AdminSemanticCacheResponse = {
  _id?: string | undefined;
  language?: string | undefined;
  response?: string | undefined;
  /** The ids of the knowledge entries that the LLM searched for. */
  searchedKnowledges?: string[] | undefined;
  /** The tools the LLM called, such as the layouts it displays and the replies it proposes. */
  toolCalls?: AdminToolCall[] | undefined;
};

export type AdminSemanticCache = {
  isVerified?: boolean | undefined;
  model?: null | string | undefined;
  modelSize?: string | undefined;
  prompt?: string | undefined;
  queries?: AdminSemanticCacheQuery[] | undefined;
  question?: string | undefined;
  responses?: AdminSemanticCacheResponse[] | undefined;
  /** False: the chat skips the cache, even when verified. */
  shouldUseCache?: boolean | undefined;
} & AdminBaseDocument;

export type AdminSetting = {
  description?: string | undefined;
  key?: string | undefined;
  /** Any JSON value: number, string, boolean, array or object. */
  value?: unknown;
} & AdminBaseDocument;

export type AdminUser = {
  conversations?: string[] | undefined;
} & AdminBaseDocument;

/** The document of each collection, as a list item, a write response and, except two, a show response. */
export type AdminDocuments = {
  bans: AdminBan;
  conversations: AdminConversation;
  knowledges: AdminKnowledge;
  'llm-limiters': AdminLlmLimiter;
  messages: AdminMessage;
  'semantic-caches': AdminSemanticCache;
  settings: AdminSetting;
  users: AdminUser;
};

/** GET /api/admin/conversations/:id: the messages populated with what the list of the conversation shows. */
export type AdminConversationShow = {
  messages?: Pick<AdminMessage, '_id' | 'questionId' | 'responseId'>[] | undefined;
} & Omit<AdminConversation, 'messages'>;

/** GET /api/admin/users/:id: the conversations populated, their message count read from `messages`. */
export type AdminUserShow = {
  conversations?: Pick<AdminConversation, '_id' | 'createdAt' | 'messages' | 'updatedAt'>[] | undefined;
  /** For the link to the chat of the user. */
  secret: string;
} & Omit<AdminUser, 'conversations'>;

/** GET /api/admin/:collection/:id */
export type AdminShowDocuments = {
  conversations: AdminConversationShow;
  users: AdminUserShow;
} & Omit<AdminDocuments, 'conversations' | 'users'>;
