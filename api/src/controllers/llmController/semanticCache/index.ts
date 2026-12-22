import type { Types } from 'mongoose';

import _ from 'lodash';

import type { ModelSize } from '../../../constants.ts';
import type { Message } from '../../../models/message/index.ts';
import type { SemanticCacheDocument } from '../../../models/semanticCache/index.ts';

import getRedisClient, { querySimilarVectorByKNN } from '../../../infra/redis/index.ts';
import SemanticCacheModel from '../../../models/semanticCache/index.ts';
import { mapAsync } from '../../../utils/promise/index.ts';
import { getSetting } from '../../settingController/index.ts';
import { getEmbedding, getVectorStore } from '../embedding/index.ts';

/** An answer of the LLM in one language, with what a hit needs to give it again whole. */
export type CachedAnswer = {
  language: string | undefined;
  /** The text. */
  response: string;
  /** The knowledge entries that the LLM searched for. */
  searchedKnowledges?: Types.ObjectId[] | undefined;
  toolCalls?: Message['toolCalls'] | undefined;
};

type SemanticCacheCheck = {
  questionEmbedding: number[];
  /** The closest cache within `LLM_SEMANTIC_CACHE_MAX_DISTANCE`, usable or not (`shouldUseCache`). */
  semanticCache: null | SemanticCacheDocument;
  totalTokens: number;
};

/**
 * Looks for a cached answer to a question close enough to this one, and records the question on the cache found.
 *
 * @param question - The question of the visitor.
 * @param messageId - The message that asks it, recorded with the question.
 */
export async function checkSemanticCache(
  question: string,
  messageId: null | Types.ObjectId = null,
): Promise<SemanticCacheCheck> {
  const LLM_SEMANTIC_CACHE_MAX_DISTANCE = await getSetting('LLM_SEMANTIC_CACHE_MAX_DISTANCE');
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding: questionEmbedding, totalTokens } = await getEmbedding(question, model);

  const result: SemanticCacheCheck = {
    questionEmbedding,
    semanticCache: null,
    totalTokens,
  };

  const [nearest] = await querySimilarVectorByKNN(questionEmbedding, {
    indexKey: store.indexKey,
    resultCount: 1,
    returnFields: ['semanticCacheId', 'semanticCacheQuestion'],
    vectorField: 'semanticCacheVector',
  });

  // If the distance is too far, we don't consider it as a match
  if (!nearest || Number(nearest['score']) > LLM_SEMANTIC_CACHE_MAX_DISTANCE) {
    return result;
  }

  // A returned field of the index: the id written by createSemanticCache
  const semanticCacheId = nearest['semanticCacheId'] as string;
  const semanticCache = await SemanticCacheModel.findById(semanticCacheId);

  if (!semanticCache) {
    // This should never happen, the cache exists in redis but not in mongo
    // remove in redis
    const redisClient = await getRedisClient();
    await redisClient.del(`${store.keyPrefix}:${semanticCacheId}`);
    return result;
  }

  // add question to queries
  if (!semanticCache.queries.find((query) => query.question === question)) {
    semanticCache.queries.push({
      distance: Number(nearest['score']),
      question,
      wasUsed: semanticCache.shouldUseCache,
      ...(messageId && { message: messageId }),
    });
    await semanticCache.save();
  }

  if (!semanticCache.shouldUseCache) {
    // This cache is not usable, (because certain questions is not cacheable like the one based on the context of the previous questions)
    return { ...result, semanticCache };
  }

  return {
    ...result,
    semanticCache,
  };
}

/** Saves a new answer of the LLM in the cache, in MongoDB and in Redis with the embedding of its question. */
export async function createSemanticCache({
  messageId = null,
  model,
  modelSize,
  prompt,
  question,
  questionEmbedding,
  ...answer
}: {
  messageId?: null | Types.ObjectId | undefined;
  model: string;
  modelSize: ModelSize;
  prompt: string;
  question: string;
  questionEmbedding: number[];
} & CachedAnswer): Promise<SemanticCacheDocument> {
  const redisClient = await getRedisClient();
  // If cache doesn't exist, create a new one
  const semanticCache = await SemanticCacheModel.create({
    model,
    modelSize,
    prompt,
    queries: [
      {
        distance: 0,
        question,
        wasUsed: true,
        ...(messageId && { message: messageId }),
      },
    ],
    question,
    responses: [answer],
  });

  const { semanticCache: store } = await getVectorStore();
  await redisClient.json.set(`${store.keyPrefix}:${semanticCache._id.toString()}`, '$', {
    semanticCacheId: semanticCache._id.toString(),
    semanticCacheQuestion: question,
    semanticCacheVector: questionEmbedding,
  });

  return semanticCache;
}

/** Saves the answer of a cache in one more language, or replaces the answer it has in that language. */
export async function addResponseToSemanticCache({
  semanticCache,
  ...answer
}: { semanticCache: SemanticCacheDocument } & CachedAnswer): Promise<SemanticCacheDocument> {
  // Check if the semanticCache already has a response for this language
  const existingResponse = semanticCache.responses.find((r) => r.language === answer.language);

  if (existingResponse) {
    // If a response for this language exists, update it
    Object.assign(existingResponse, answer);
  } else {
    // If no response for this language exists, add a new one
    semanticCache.responses.push(answer);
  }

  // Save the updated semanticCache
  await semanticCache.save();

  return semanticCache;
}

/** Embeds the question of a cache again and replaces its document in Redis. */
export async function updateSemanticCacheEmbedding(
  semanticCacheId: string,
  question: string,
): Promise<{ success: true; totalTokens: number }> {
  const redisClient = await getRedisClient();
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding, totalTokens } = await getEmbedding(question, model);

  await redisClient.json.set(`${store.keyPrefix}:${semanticCacheId}`, '$', {
    semanticCacheId,
    semanticCacheQuestion: question,
    semanticCacheVector: embedding,
  });

  return {
    success: true as const,
    totalTokens,
  };
}

/** The caches closest to a question, with their distance. For debugging, in the back-office. */
export async function getNearestSemanticCache(question: string, resultCount = 5) {
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding: questionEmbedding, totalTokens } = await getEmbedding(question, model);

  const redisSemanticCache = await querySimilarVectorByKNN(questionEmbedding, {
    indexKey: store.indexKey,
    resultCount,
    returnFields: ['semanticCacheId', 'semanticCacheQuestion'],
    vectorField: 'semanticCacheVector',
  });

  const nearest = await mapAsync(redisSemanticCache, async (cache) => {
    // A returned field of the index: the id written by createSemanticCache
    const semanticCacheId = cache['semanticCacheId'] as string;
    const semanticCache = await SemanticCacheModel.findById(semanticCacheId);
    // A cache missing from MongoDB makes the whole search fail, as before.
    if (!semanticCache) throw new TypeError(`Unknown semantic cache: ${semanticCacheId}`);
    return { ...semanticCache.toObject(), score: cache['score'] };
  });

  return { nearest: _.sortBy(nearest, 'score'), totalTokens };
}

/**
 * Re-embeds the question of every semantic cache, for the current embedding model.
 *
 * @returns The total number of tokens used.
 */
export async function reEmbedAllSemanticCache(): Promise<number> {
  const semanticCaches = await SemanticCacheModel.find({}, { question: 1 });
  const results = await mapAsync(
    semanticCaches,
    (semanticCache) => {
      // A cache without question cannot be embedded: the provider refused it before, with its own error.
      if (typeof semanticCache.question !== 'string') {
        throw new TypeError(`The semantic cache ${semanticCache._id.toString()} has no question`);
      }
      return updateSemanticCacheEmbedding(semanticCache._id.toString(), semanticCache.question);
    },
    { concurrency: 10 },
  );
  return _.sumBy(results, 'totalTokens');
}
