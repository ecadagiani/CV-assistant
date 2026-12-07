import BPromise from 'bluebird';
import _ from 'lodash';

import getRedisClient, { querySimilarVectorByKNN } from '../../../infra/redis/index.ts';
import SemanticCacheModel from '../../../models/semanticCache/index.ts';
import { getSetting } from '../../settingController/index.js';
import { getEmbedding, getVectorStore } from '../embedding/index.ts';

export async function checkSemanticCache(question, messageId = null) {
  const LLM_SEMANTIC_CACHE_MAX_DISTANCE = await getSetting('LLM_SEMANTIC_CACHE_MAX_DISTANCE');
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding: questionEmbedding, totalTokens } = await getEmbedding(question, model);

  const result = {
    questionEmbedding,
    semanticCache: null,
    totalTokens,
  };

  const redisSemanticCache = await querySimilarVectorByKNN(questionEmbedding, {
    indexKey: store.indexKey,
    resultCount: 1,
    returnFields: ['semanticCacheId', 'semanticCacheQuestion'],
    vectorField: 'semanticCacheVector',
  });

  // If the distance is too far, we don't consider it as a match
  if (
    !redisSemanticCache ||
    !redisSemanticCache.length ||
    redisSemanticCache[0].score > LLM_SEMANTIC_CACHE_MAX_DISTANCE
  ) {
    return result;
  }

  const semanticCacheId = redisSemanticCache[0].semanticCacheId;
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
      distance: redisSemanticCache[0].score,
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

export async function createSemanticCache({
  language,
  messageId = null,
  model,
  modelSize,
  prompt,
  question,
  questionEmbedding,
  response,
}) {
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
    responses: [
      {
        language,
        response,
      },
    ],
  });

  const { semanticCache: store } = await getVectorStore();
  await redisClient.json.set(`${store.keyPrefix}:${semanticCache._id}`, '$', {
    semanticCacheId: semanticCache._id,
    semanticCacheQuestion: question,
    semanticCacheVector: questionEmbedding,
  });

  return semanticCache;
}

export async function addResponseToSemanticCache({ language, response, semanticCache }) {
  // Check if the semanticCache already has a response for this language
  const existingResponseIndex = semanticCache.responses.findIndex((r) => r.language === language);

  if (existingResponseIndex !== -1) {
    // If a response for this language exists, update it
    semanticCache.responses[existingResponseIndex].response = response;
  } else {
    // If no response for this language exists, add a new one
    semanticCache.responses.push({ language, response });
  }

  // Save the updated semanticCache
  await semanticCache.save();

  return semanticCache;
}

export async function updateSemanticCacheEmbedding(semanticCacheId, question) {
  const redisClient = await getRedisClient();
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding, totalTokens } = await getEmbedding(question, model);

  await redisClient.json.set(`${store.keyPrefix}:${semanticCacheId}`, '$', {
    semanticCacheId,
    semanticCacheQuestion: question,
    semanticCacheVector: embedding,
  });

  return {
    success: true,
    totalTokens,
  };
}

export async function getNearestSemanticCache(question, resultCount = 5) {
  // for debugging
  const { model, semanticCache: store } = await getVectorStore();
  const { embedding: questionEmbedding, totalTokens } = await getEmbedding(question, model);

  const redisSemanticCache = await querySimilarVectorByKNN(questionEmbedding, {
    indexKey: store.indexKey,
    resultCount,
    returnFields: ['semanticCacheId', 'semanticCacheQuestion'],
    vectorField: 'semanticCacheVector',
  });

  const nearest = await BPromise.map(redisSemanticCache, async (cache) => {
    const semanticCache = await SemanticCacheModel.findById(cache.semanticCacheId);
    return { ...semanticCache.toObject(), score: cache.score };
  });

  return { nearest: _.sortBy(nearest, 'score'), totalTokens };
}

/**
 * Re-embeds the question of every semantic cache, for the current embedding model.
 *
 * @returns {Promise<number>} The total number of tokens used.
 */
export async function reEmbedAllSemanticCache() {
  const semanticCaches = await SemanticCacheModel.find({}, { question: 1 });
  const results = await BPromise.map(
    semanticCaches,
    (semanticCache) => updateSemanticCacheEmbedding(semanticCache._id.toString(), semanticCache.question),
    { concurrency: 10 },
  );
  return _.sumBy(results, 'totalTokens');
}
