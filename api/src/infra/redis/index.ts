import { createClient, SCHEMA_FIELD_TYPE, SCHEMA_VECTOR_FIELD_ALGORITHM } from 'redis';

import { REDIS_HOST, REDIS_PASSWORD, REDIS_PORT } from '../../config/index.ts';
import { float32Buffer } from '../../utils/buffer/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';

type RedisClient = ReturnType<typeof createClient>;

// in ms: each attempt to reconnect waits one step more than the previous one, up to the maximum
const RECONNECT_DELAY_STEP = 500;
const MAX_RECONNECT_DELAY = 10_000;

let redisClient: null | RedisClient = null;

const getRedisClient = async (): Promise<RedisClient> => {
  if (!redisClient) {
    redisClient = createClient({
      ...(REDIS_PASSWORD === undefined ? {} : { password: REDIS_PASSWORD }),
      // RESP2, the protocol of redis 4 and 5: the FT.SEARCH, FT._LIST and JSON.GET replies keep their shape
      RESP: 2,
      socket: {
        // never an Error: it closes the client for good, and getRedisClient would keep returning that closed client
        reconnectStrategy(retries: number) {
          // once per outage, when the delay reaches its maximum: the 'error' event below logs each attempt
          if (retries === MAX_RECONNECT_DELAY / RECONNECT_DELAY_STEP) {
            void logError(
              { withStdOut: true },
              `Redis still unreachable after ${String(retries)} attempts, retrying every ${String(MAX_RECONNECT_DELAY / 1000)} s until it is back`,
            );
          }
          return Math.min(retries * RECONNECT_DELAY_STEP, MAX_RECONNECT_DELAY);
        },
      },
      url: `redis://${REDIS_HOST ?? ''}:${REDIS_PORT ?? ''}`,
    });

    redisClient.on('connect', () => {
      void logInfo({ withStdOut: true }, 'Connected to Redis');
    });

    redisClient.on('error', (err: unknown) => {
      void logError({ withStdOut: true }, 'Redis error:', err);
    });

    await redisClient.connect();
  }
  return redisClient;
};

export default getRedisClient;

/**
 * Redis names of the vectors of one embedding model and size: the vectors of two models never share an index, and
 * an index is never queried with vectors of another size (its DIM is fixed at creation).
 *
 * @param embeddingModel - The provider:model id of the embedding model, e.g. openai:text-embedding-3-large.
 * @param embeddingSize - The dimension of its vectors.
 * @returns The JSON documents are stored at `${keyPrefix}:${mongoId}`.
 */
export function vectorStoreKeys(embeddingModel: string, embeddingSize: number) {
  const store = `${embeddingModel}:${String(embeddingSize)}`;
  return {
    knowledges: { indexKey: `idx:${store}:knowledges`, keyPrefix: `emb:${store}:knowledges` },
    semanticCache: { indexKey: `idx:${store}:semanticCache`, keyPrefix: `emb:${store}:semanticCache` },
  };
}

// Indexes of the single embedding model of the first versions: dropped with their documents at startup. The 'emb:'
// prefix of the per-model keys keeps them out of these indexes, whose prefixes are 'knowledges:' and 'semanticCache:'.
const LEGACY_INDEX_KEYS = ['idx:knowledges', 'idx:semanticCache'];

function textField(name: string) {
  return { AS: name, NOSTEM: true, SORTABLE: false, type: SCHEMA_FIELD_TYPE.TEXT } as const;
}

function vectorField(name: string, embeddingSize: number) {
  return {
    ALGORITHM: SCHEMA_VECTOR_FIELD_ALGORITHM.FLAT,
    AS: name,
    BLOCK_SIZE: 111,
    DIM: embeddingSize,
    DISTANCE_METRIC: 'L2',
    INITIAL_CAP: 111,
    type: SCHEMA_FIELD_TYPE.VECTOR,
    TYPE: 'FLOAT32',
  } as const;
}

type EmbeddingStore = {
  embeddingModel: string;
  embeddingSize: number;
};

/**
 * Creates the knowledge and semantic cache indexes of an embedding model and size, each one only if it does not exist
 * yet.
 *
 * @param options.embeddingModel - The provider:model id, the LLM_EMBEDDING_MODEL setting.
 * @param options.embeddingSize - Dimension of its vectors, the LLM_EMBEDDING_SIZE setting.
 * @returns created is true when at least one index was created.
 */
export async function ensureVectorIndexes({
  embeddingModel,
  embeddingSize,
}: EmbeddingStore): Promise<{ created: boolean }> {
  // https://redis.io/learn/howtos/solutions/vector/getting-started-vector
  const client = await getRedisClient();
  const { knowledges, semanticCache } = vectorStoreKeys(embeddingModel, embeddingSize);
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
      void logInfo({ withStdOut: true }, `Redis index ${indexKey} created`);
      created = true;
    }
  }
  return { created };
}

/** The two kinds of Redis documents, as vectorStoreKeys names them. */
export type VectorCollection = keyof ReturnType<typeof vectorStoreKeys>;

/**
 * Deletes the Redis documents of a knowledge or a semantic cache, for every embedding model.
 *
 * @param id - The MongoDB id of the knowledge or the semantic cache.
 */
export async function deleteVectorDocuments(collection: VectorCollection, id: string): Promise<void> {
  const client = await getRedisClient();
  // each iteration yields the keys of one SCAN reply, possibly none
  for await (const keys of client.scanIterator({ MATCH: `emb:*:${collection}:${id}` })) {
    if (keys.length > 0) await client.del(keys);
  }
}

/**
 * Lists the MongoDB ids that name the Redis documents of a collection, for every embedding model, each id once.
 * A key that does not end with the collection and an id, as ObjectId writes it, is left out.
 */
export async function listVectorDocumentIds(collection: VectorCollection): Promise<string[]> {
  const client = await getRedisClient();
  // eslint-disable-next-line security/detect-non-literal-regexp -- one of the two names of VectorCollection
  const keyEnd = new RegExp(`:${collection}:([\\da-f]{24})$`);
  const ids = new Set<string>();
  for await (const keys of client.scanIterator({ MATCH: `emb:*:${collection}:*` })) {
    for (const key of keys) {
      const id = keyEnd.exec(key)?.[1];
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

/**
 * Drops the indexes of the first versions with their documents, then creates the indexes of the embedding model.
 *
 * @param options.embeddingModel - The provider:model id, the LLM_EMBEDDING_MODEL setting.
 * @param options.embeddingSize - Dimension of its vectors, the LLM_EMBEDDING_SIZE setting.
 * @returns created is true when an index of the model was created: its documents then have to be embedded again.
 */
export async function initRedis({ embeddingModel, embeddingSize }: EmbeddingStore): Promise<{ created: boolean }> {
  const client = await getRedisClient();
  const existing = await client.ft._list();
  for (const indexKey of LEGACY_INDEX_KEYS.filter((key) => existing.includes(key))) {
    await client.ft.dropIndex(indexKey, { DD: true });
    void logInfo({ withStdOut: true }, `Legacy Redis index ${indexKey} dropped with its documents`);
  }
  return ensureVectorIndexes({ embeddingModel, embeddingSize });
}

type KnnQuery = {
  /** The key of the index to search. */
  indexKey: string;
  /** The number of results to return. */
  resultCount?: number | undefined;
  /** The fields to return in the search results, with the score. */
  returnFields: string[];
  /** The field in the index that contains the vector data. */
  vectorField: string;
};

/**
 * Queries the top N documents that best match the query vector using K-Nearest Neighbors (KNN).
 *
 * @param embedding - The embedding vector to search for.
 * @returns The fields asked for and the score of each document, the closest first.
 * @throws {Error} If the embedding is missing.
 */
export const querySimilarVectorByKNN = async (
  embedding: number[],
  { indexKey, resultCount = 5, returnFields, vectorField: vectorFieldName }: KnnQuery,
) => {
  // A KNN query will give us the top n documents that best match the query vector.
  // https://redis.io/docs/interact/search-and-query/query/
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- guards the JavaScript callers
  if (!embedding) {
    throw new Error('embedding must be provided');
  }

  const redisClientKnn = await getRedisClient();

  const searchQuery = `*=>[KNN ${String(resultCount)} @${vectorFieldName} $searchBlob AS score]`;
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

  return results.documents.map((d) => d.value);
};
