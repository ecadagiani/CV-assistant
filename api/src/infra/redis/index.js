import { createClient, SchemaFieldTypes, VectorAlgorithms } from 'redis';

import { REDIS_HOST, REDIS_PASSWORD, REDIS_PORT } from '../../config/index.js';
import { float32Buffer } from '../../utils/buffer/index.js';
import { logError, logInfo } from '../../utils/logger/index.js';

let redisClient = null;

const getRedisClient = async () => {
  if (!redisClient) {
    redisClient = createClient({
      connectTimeout: 10000, // in milliseconds
      password: REDIS_PASSWORD,
      socket: {
        reconnectStrategy(retries) {
          if (retries > 20) {
            logError({ withStdOut: true }, 'Too many attempts to reconnect. Redis connection was terminated');
            return new Error('Too many retries.');
          }
          return retries * 500;
        },
      },
      url: `redis://${REDIS_HOST}:${REDIS_PORT}`,
    });

    redisClient.on('connect', () => {
      logInfo({ withStdOut: true }, 'Connected to Redis');
    });

    redisClient.on('error', (err) => {
      logError({ withStdOut: true }, 'Redis error:', err);
    });

    await redisClient.connect();
  }
  return redisClient;
};

export default getRedisClient;

export const KNOWLEDGES_KEY_PREFIX = 'knowledges';
export const KNOWLEDGES_INDEX_KEY = 'idx:knowledges';

export const SEMANTIC_CACHE_KEY_PREFIX = 'semanticCache';
export const SEMANTIC_CACHE_INDEX_KEY = 'idx:semanticCache';

const createRedisIndex = async (embeddingSize) => {
  // https://redis.io/learn/howtos/solutions/vector/getting-started-vector
  const nodeRedisClient = await getRedisClient();

  const knowledgeSchema = {
    '$.knowledgeId': {
      AS: 'knowledgeId',
      NOSTEM: true,
      SORTABLE: false,
      type: SchemaFieldTypes.TEXT,
    },
    '$.knowledgeKey': {
      AS: 'knowledgeKey',
      NOSTEM: true,
      SORTABLE: false,
      type: SchemaFieldTypes.TEXT,
    },
    '$.knowledgeText': {
      AS: 'knowledgeText',
      NOSTEM: true,
      SORTABLE: false,
      type: SchemaFieldTypes.TEXT,
    },
    '$.knowledgeVector': {
      ALGORITHM: VectorAlgorithms.FLAT,
      AS: 'knowledgeVector',
      BLOCK_SIZE: 111,
      DIM: embeddingSize,
      DISTANCE_METRIC: 'L2',
      INITIAL_CAP: 111,
      type: SchemaFieldTypes.VECTOR,
      TYPE: 'FLOAT32',
    },
  };
  const semanticCacheSchema = {
    '$.semanticCacheId': {
      AS: 'semanticCacheId',
      NOSTEM: true,
      SORTABLE: false,
      type: SchemaFieldTypes.TEXT,
    },
    '$.semanticCacheQuestion': {
      AS: 'semanticCacheQuestion',
      NOSTEM: true,
      SORTABLE: false,
      type: SchemaFieldTypes.TEXT,
    },
    '$.semanticCacheVector': {
      ALGORITHM: VectorAlgorithms.FLAT,
      AS: 'semanticCacheVector',
      BLOCK_SIZE: 111,
      DIM: embeddingSize,
      DISTANCE_METRIC: 'L2',
      INITIAL_CAP: 111,
      type: SchemaFieldTypes.VECTOR,
      TYPE: 'FLOAT32',
    },
  };

  try {
    await nodeRedisClient.ft.dropIndex(KNOWLEDGES_INDEX_KEY);
    await nodeRedisClient.ft.dropIndex(SEMANTIC_CACHE_INDEX_KEY);
  } catch (indexErr) {
    logError({ withStdOut: true }, 'Redis index drop error:', indexErr);
  }
  await nodeRedisClient.ft.create(KNOWLEDGES_INDEX_KEY, knowledgeSchema, {
    ON: 'JSON',
    PREFIX: `${KNOWLEDGES_KEY_PREFIX}:`,
  });
  await nodeRedisClient.ft.create(SEMANTIC_CACHE_INDEX_KEY, semanticCacheSchema, {
    ON: 'JSON',
    PREFIX: `${SEMANTIC_CACHE_KEY_PREFIX}:`,
  });
  logInfo({ withStdOut: true }, 'Redis index created');
};

/**
 * Recreates the vector indexes of the knowledge base and the semantic cache.
 *
 * @param {Object} options
 * @param {number} options.embeddingSize - Dimension of the embedding vectors, the OPENAI_EMBEDDING_SIZE setting.
 * @returns {Promise<void>}
 */
export async function initRedis({ embeddingSize }) {
  await createRedisIndex(embeddingSize);
}

/**
 * Queries the top N documents that best match the query vector using K-Nearest Neighbors (KNN).
 *
 * @param {Array<number>} embedding - The embedding vector to search for.
 * @param {Object} options - The options for the query.
 * @param {string} options.vectorField - The field in the index that contains the vector data.
 * @param {string} options.indexKey - The key of the index to search.
 * @param {Array<string>} options.returnFields - The fields to return in the search results.
 * @param {number} [options.resultCount=5] - The number of results to return.
 * @returns {Promise<Array<{id: string, value: {score: number, knowledgeText: string, knowledgeId: string}}>>} An object containing the search results and the total tokens used.
 * @throws {Error} If the search text is empty.
 */
export const querySimilarVectorByKNN = async (embedding, { indexKey, resultCount = 5, returnFields, vectorField }) => {
  // A KNN query will give us the top n documents that best match the query vector.
  // https://redis.io/docs/interact/search-and-query/query/
  if (!embedding) {
    throw new Error('embedding must be provided');
  }

  const redisClientKnn = await getRedisClient();

  const searchQuery = `*=>[KNN ${resultCount} @${vectorField} $searchBlob AS score]`;
  const results = await redisClientKnn.ft.search(indexKey, searchQuery, {
    DIALECT: 2,
    LIMIT: { from: 0, size: resultCount },
    PARAMS: {
      searchBlob: float32Buffer(embedding),
    },
    RETURN: ['score', ...returnFields],
    SORTBY: {
      BY: 'score',
    },
  });

  return results?.documents.map((d) => d.value);
};
