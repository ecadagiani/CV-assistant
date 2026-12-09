/**
 * The JSON of the admin routes (/api/admin), read by the API and by the admin package: a date is an ISO
 * string, a MongoDB id a string. An optional key is written `key?: T | undefined`, like in payloads.ts.
 * Imports nothing but the contract: the admin bundles it as it is.
 */
import type { AdminSemanticCacheQuery, AdminSemanticCacheResponse } from './adminDocuments.ts';

export type * from './adminDocuments.ts';

export type AdminResourceName =
  'bans' | 'conversations' | 'knowledges' | 'llm-limiters' | 'messages' | 'semantic-caches' | 'settings' | 'users';

/** How a list filter reads its value: `date` takes `.from` and `.to`, `enum` one of its values. */
export type AdminFilterType = 'boolean' | 'date' | 'id' | 'number' | 'text' | { enum: readonly string[] };

/** The order of a list: a path of the document and its direction. */
export type AdminSort = { by: string; direction: 'asc' | 'desc' };

/** GET /api/admin/meta; `defaultSorts` is the order of a list whose query names none. */
export type AdminMeta = {
  defaultSorts: Record<AdminResourceName, AdminSort>;
  filters: Record<AdminResourceName, Record<string, AdminFilterType>>;
  frontUrl: string;
};

/** GET /api/admin/:resource: one page of documents, each holding only the list fields of its resource. */
export type AdminListResponse<Doc> = { items: Doc[]; total: number };

/** Body of every admin error response; `fields` maps a field path to its error, on a 400 of a write. */
export type AdminWriteError = { error: string; fields?: Record<string, string> | undefined };

/** GET /api/admin/semantic-caches/:id/nearest: the closest caches first, the cache itself left out. */
export type AdminNearestResponse = { nearest: { _id: string; question: string; score: number }[]; totalTokens: number };

/** POST /api/admin/:resource/bulk-delete */
export type AdminBulkDeleteInput = { ids: string[] };
export type AdminBulkDeleteResponse = { deleted: number };

/** POST /api/admin/session; the session itself travels in the httpOnly cookie, never in a body. */
export type AdminLoginInput = { password: string; username: string };

// Write bodies: POST /api/admin/:resource sends the whole input, PATCH /api/admin/:resource/:id any subset
// of it (Partial). A resource without input is read-only, or update-only for the semantic caches.

export type AdminBanInput = {
  active?: boolean | undefined;
  reason: string;
  type: 'COUNTRY' | 'IP_REGEX' | 'IP';
  value: string;
};

export type AdminSettingInput = {
  description?: string | undefined;
  key: string;
  /** Any JSON value; an object key starting with `$` is refused. */
  value: unknown;
};

export type AdminKnowledgeInput = { key: string; text: string };

/** PATCH only: a semantic cache is created by the chat. The arrays replace the stored ones. */
export type AdminSemanticCacheInput = {
  isVerified: boolean;
  queries: AdminSemanticCacheQuery[];
  question: string;
  responses: AdminSemanticCacheResponse[];
  shouldUseCache: boolean;
};

/** PATCH only: a limiter is created by the chat. */
export type AdminLlmLimiterInput = {
  largeModelCount: number;
  largeModelLimit: number;
  slimModelCount: number;
  slimModelLimit: number;
};

/** A day of a series: a day without activity, added by the aggregation, has only its date. */
type AdminDayCount = { count?: number | undefined; date: string };

/** A day of a series of ids (questionId, responseId): the count of each id that day. */
export type AdminDayIds = { date: string; ids?: Record<string, number> | undefined };

/**
 * GET /api/admin/stats: the figures and daily series of the dashboard. A null is what MongoDB answers for an
 * average, a minimum, a maximum or a percentile over no value, and what JSON makes of NaN.
 */
export type AdminStats = {
  averageConversationLength: number;
  averageConversationLengthPerDayEvolution: { average?: null | number | undefined; date: string }[];
  ipCountryRepartition: { count: number; country: string }[];
  messageProcessDurationPerDayEvolution?:
    | {
        date: string;
        /** Null, as the minimum, the maximum and each percentile, on a day whose messages have no `repliedAt`. */
        processDurationAvg?: null | number | undefined;
        processDurationMax?: null | number | undefined;
        processDurationMin?: null | number | undefined;
        /** [firstQuartile, median, thirdQuartile] */
        processDurationPercentile?: (null | number)[] | undefined;
      }[]
    | undefined;
  nbConversations: number;
  nbFallbackNErrorPerDayEvolution: { date: string; isError: number; isFallback: number; isLlmTimeout: number }[];
  nbLiveConversationPerDayEvolutionLastMonth: AdminDayCount[];
  nbLiveConversationPerDayEvolutionLastYear: AdminDayCount[];
  /** The global limit setting minus this month's consumption: null when the setting is not a number. */
  nbLlmLargeGenerationRemaining: null | number;
  nbLlmResponsePerDayEvolution?:
    { date: string; isCached: number; isLargeGenerated: number; isSlimGenerated: number }[] | undefined;
  nbLlmSlimGenerationRemaining: null | number;
  nbMessages: number;
  nbNewUserPerDayEvolution: AdminDayCount[];
  nbQuestionIdPerDayEvolution: AdminDayIds[];
  nbResponseIdPerDayEvolution: AdminDayIds[];
  nbUserAskContactPerDayEvolution: AdminDayCount[];
  nbUsers: number;
  originPerDayEvolution: { date: string; origins?: Record<string, number> | undefined }[];
  originRepartition: { count: number; origin: string }[];
  pricePerDayEvolution?:
    | {
        date: string;
        embeddingTokens?: number | undefined;
        largeCompletionTokens?: number | undefined;
        nbIntentRequest?: number | undefined;
        price?: null | number | undefined;
        slimCompletionTokens?: number | undefined;
      }[]
    | undefined;
};
