/** The answers of the LLM, kept to answer a close question again without it once the admin has approved them. */
import type { Types } from 'mongoose';

import _ from 'lodash';

import type { ModelSize } from '../../constants.ts';
import type { SemanticCacheDocument } from '../../models/semanticCache.ts';
import type { ToolCallRecord } from './tools/types.ts';

import { deleteVectorDocuments, findNearestDocuments, saveVectorDocument } from '../../infra/redis/vectorDocuments.ts';
import { SemanticCacheModel } from '../../models/semanticCache.ts';
import { mapAsync } from '../../utils/promise.ts';
import { getSetting } from '../settingController/index.ts';
import { getEmbedding, getVectorStore } from './embedding.ts';

/** Finds the answer that a cache may give in this language: none while the admin has not approved the cache. */
export function findUsableResponse(cache: SemanticCacheDocument, language: string | undefined) {
  return cache.shouldUseCache ? cache.responses.find((response) => response.language === language) : undefined;
}

/**
 * Finds the closest cache within LLM_SEMANTIC_CACHE_MAX_DISTANCE, usable or not (see findUsableResponse), and deletes a
 * vector whose cache is gone from MongoDB.
 */
export async function findCloseCache(question: string) {
  const { nearest, questionEmbedding, totalTokens } = await findNearestCaches(question, 1);
  const notFound = { match: undefined, questionEmbedding, totalTokens };

  const [closest] = nearest;
  const maxDistance = await getSetting('LLM_SEMANTIC_CACHE_MAX_DISTANCE');
  if (!closest || closest.distance > maxDistance) return notFound;

  const { distance, semanticCacheId } = closest;
  const cache = await SemanticCacheModel.findById(semanticCacheId);
  if (!cache) {
    await deleteVectorDocuments('semanticCache', semanticCacheId);
    return notFound;
  }
  return { match: { cache, distance }, questionEmbedding, totalTokens };
}

type CacheMatch = { cache: SemanticCacheDocument; distance: number };
type Query = { language: string | undefined; messageId: Types.ObjectId; question: string };

/** Adds a question to those that led to a cache, once, with whether the answer of the cache was used. */
export async function recordQuery(
  { cache, distance }: CacheMatch,
  { language, messageId, question }: Query,
): Promise<void> {
  if (cache.queries.some((query) => query.question === question)) return;
  const wasUsed = findUsableResponse(cache, language) !== undefined;
  cache.queries.push({ distance, message: messageId, question, wasUsed });
  await cache.save();
}

/** Lists the caches closest to a question, the closest first. For the admin. */
export async function getNearestSemanticCaches(question: string, resultCount = 5) {
  const { nearest, totalTokens } = await findNearestCaches(question, resultCount);
  const caches = await mapAsync(nearest, async ({ distance, semanticCacheId }) => {
    const semanticCache = await SemanticCacheModel.findById(semanticCacheId);
    if (!semanticCache) throw new TypeError(`Unknown semantic cache: ${semanticCacheId}`);
    return { ...semanticCache.toObject(), distance };
  });
  return { nearest: caches, totalTokens };
}

async function findNearestCaches(question: string, resultCount: number) {
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding: questionEmbedding, totalTokens } = await getEmbedding(question, model);
  const nearest = await findNearestDocuments(questionEmbedding, {
    indexKey: store.indexKey,
    resultCount,
    returnFields: ['semanticCacheId'],
    vectorField: 'semanticCacheVector',
  });
  return { nearest, questionEmbedding, totalTokens };
}

type NewSemanticCache = {
  /** The language of the question, and of its answer. */
  language: string | undefined;
  messageId?: Types.ObjectId | undefined;
  model: string;
  modelSize: ModelSize;
  prompt: string;
  question: string;
  questionEmbedding: number[];
  /** The text of the answer. */
  response: string;
  /** The knowledge entries that the LLM searched for. */
  searchedKnowledges?: string[] | undefined;
  toolCalls?: ToolCallRecord[] | undefined;
};

/** Saves a new answer of the LLM, with what a later question needs to get it again whole. */
export async function createSemanticCache({
  messageId,
  model,
  modelSize,
  prompt,
  question,
  questionEmbedding,
  ...answer
}: NewSemanticCache): Promise<SemanticCacheDocument> {
  const semanticCache = await SemanticCacheModel.create({
    model,
    modelSize,
    prompt,
    queries: [{ distance: 0, question, wasUsed: true, ...(messageId && { message: messageId }) }],
    question,
    responses: [answer],
  });
  const { semanticCache: store } = await getVectorStore();
  await saveQuestionVector(store, semanticCache._id.toString(), { embedding: questionEmbedding, question });
  return semanticCache;
}

/** Embeds the question of a cache with the current embedding model, and returns the tokens used. */
export async function updateSemanticCacheEmbedding(semanticCacheId: string, question: string): Promise<number> {
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding, totalTokens } = await getEmbedding(question, model);
  await saveQuestionVector(store, semanticCacheId, { embedding, question });
  return totalTokens;
}

async function saveQuestionVector(
  store: { keyPrefix: string },
  semanticCacheId: string,
  { embedding, question }: { embedding: number[]; question: string },
): Promise<void> {
  await saveVectorDocument(store, semanticCacheId, {
    semanticCacheId,
    semanticCacheQuestion: question,
    semanticCacheVector: embedding,
  });
}

/** Embeds the question of every cache again, and returns the tokens used. */
export async function reEmbedAllSemanticCache(): Promise<number> {
  const semanticCaches = await SemanticCacheModel.find({}, { question: 1 });
  const tokens = await mapAsync(
    semanticCaches,
    ({ _id, question }) => {
      if (!question) throw new TypeError(`The semantic cache ${_id.toString()} has no question`);
      return updateSemanticCacheEmbedding(_id.toString(), question);
    },
    { concurrency: 10 },
  );
  return _.sum(tokens);
}
