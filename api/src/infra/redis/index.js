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

/**
 * Redis names of the vectors of one embedding model: each model has its own keys and its own indexes, so switching
 * the LLM_EMBEDDING_MODEL setting back and forth needs no re-embedding, and the vector size can differ per model.
 *
 * @param {string} embeddingModel - The provider:model id of the embedding model, e.g. openai:text-embedding-3-large.
 * @returns {{knowledges: {indexKey: string, keyPrefix: string}, semanticCache: {indexKey: string, keyPrefix: string}}}
 *   The JSON documents are stored at `${keyPrefix}:${mongoId}`.
 */
export function vectorStoreKeys(embeddingModel) {
  return {
    knowledges: { indexKey: `idx:${embeddingModel}:knowledges`, keyPrefix: `emb:${embeddingModel}:knowledges` },
    semanticCache: {
      indexKey: `idx:${embeddingModel}:semanticCache`,
      keyPrefix: `emb:${embeddingModel}:semanticCache`,
    },
  };
}

// Indexes of the single embedding model of the first versions, whose prefixes ('knowledges:', 'semanticCache:')
// would also match the per-model keys if they started with them: dropped with their documents at startup.
const LEGACY_INDEX_KEYS = ['idx:knowledges', 'idx:semanticCache'];

function textField(name) {
  return { AS: name, NOSTEM: true, SORTABLE: false, type: SchemaFieldTypes.TEXT };
}

function vectorField(name, embeddingSize) {
  return {
    ALGORITHM: VectorAlgorithms.FLAT,
    AS: name,
    BLOCK_SIZE: 111,
    DIM: embeddingSize,
    DISTANCE_METRIC: 'L2',
    INITIAL_CAP: 111,
    type: SchemaFieldTypes.VECTOR,
    TYPE: 'FLOAT32',
  };
}

/**
 * Creates the knowledge and semantic cache indexes of an embedding model, each one only if it does not exist yet.
 *
 * @param {Object} options
 * @param {string} options.embeddingModel - The provider:model id, the LLM_EMBEDDING_MODEL setting.
 * @param {number} options.embeddingSize - Dimension of its vectors, the LLM_EMBEDDING_SIZE setting.
 * @returns {Promise<{created: boolean}>} created is true when at least one index was created.
 */
export async function ensureVectorIndexes({ embeddingModel, embeddingSize }) {
  // https://redis.io/learn/howtos/solutions/vector/getting-started-vector
  const client = await getRedisClient();
  const { knowledges, semanticCache } = vectorStoreKeys(embeddingModel);
  const indexes = [
    {
      ...knowledges,
      schema: {
        '$.knowledgeId': textField('knowledgeId'),
        '$.knowledgeKey': textField('knowledgeKey'),
        '$.knowledgeText': textField('knowledgeText'),
        '$.knowledgeVector': vectorField('knowledgeVector', embeddingSize),
      },
    },
    {
      ...semanticCache,
      schema: {
        '$.semanticCacheId': textField('semanticCacheId'),
        '$.semanticCacheQuestion': textField('semanticCacheQuestion'),
        '$.semanticCacheVector': vectorField('semanticCacheVector', embeddingSize),
      },
    },
  ];

  const existing = await client.ft._list();
  let created = false;
  for (const { indexKey, keyPrefix, schema } of indexes) {
    if (!existing.includes(indexKey)) {
      await client.ft.create(indexKey, schema, { ON: 'JSON', PREFIX: `${keyPrefix}:` });
      logInfo({ withStdOut: true }, `Redis index ${indexKey} created`);
      created = true;
    }
  }
  return { created };
}

/**
 * Deletes the Redis documents of a knowledge or a semantic cache, for every embedding model.
 *
 * @param {'knowledges' | 'semanticCache'} collection
 * @param {string} id - The MongoDB id of the knowledge or the semantic cache.
 * @returns {Promise<void>}
 */
export async function deleteVectorDocuments(collection, id) {
  const client = await getRedisClient();
  for await (const key of client.scanIterator({ MATCH: `emb:*:${collection}:${id}` })) {
    await client.del(key);
  }
}

/**
 * Drops the indexes of the first versions with their documents, then creates the indexes of the embedding model.
 *
 * @param {Object} options
 * @param {string} options.embeddingModel - The provider:model id, the LLM_EMBEDDING_MODEL setting.
 * @param {number} options.embeddingSize - Dimension of its vectors, the LLM_EMBEDDING_SIZE setting.
 * @returns {Promise<{created: boolean}>} created is true when an index of the model was created: its documents
 *   then have to be embedded again.
 */
export async function initRedis({ embeddingModel, embeddingSize }) {
  const client = await getRedisClient();
  const existing = await client.ft._list();
  for (const indexKey of LEGACY_INDEX_KEYS.filter((key) => existing.includes(key))) {
    await client.ft.dropIndex(indexKey, { DD: true });
    logInfo({ withStdOut: true }, `Legacy Redis index ${indexKey} dropped with its documents`);
  }
  return ensureVectorIndexes({ embeddingModel, embeddingSize });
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
