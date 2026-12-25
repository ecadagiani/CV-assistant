import { SCHEMA_FIELD_TYPE, SCHEMA_VECTOR_FIELD_ALGORITHM } from 'redis';

import { logInfo } from '../../utils/logger.ts';
import { getRedisClient } from './client.ts';

type EmbeddingStore = {
  /** As provider:model, such as `openai:text-embedding-3-large`. */
  embeddingModel: string;
  /** The number of dimensions of its vectors. */
  embeddingSize: number;
};

/** The indexes of the first versions, which knew a single embedding model. */
const LEGACY_INDEX_KEYS = ['idx:knowledges', 'idx:semanticCache'];

/** How many vectors Redis makes room for at a time. Any small number would do. */
const VECTORS_PER_BLOCK = 111;

/**
 * Names the Redis indexes of an embedding model, and the documents they cover: `${keyPrefix}:${mongoId}`. The size is in
 * the names because an index only takes the vectors of one size.
 */
export function vectorStoreKeys(embeddingModel: string, embeddingSize: number) {
  const store = `${embeddingModel}:${String(embeddingSize)}`;
  return {
    knowledges: { indexKey: `idx:${store}:knowledges`, keyPrefix: `emb:${store}:knowledges` },
    semanticCache: { indexKey: `idx:${store}:semanticCache`, keyPrefix: `emb:${store}:semanticCache` },
  };
}

export type VectorCollection = keyof ReturnType<typeof vectorStoreKeys>;

/** Creates the indexes that Redis lacks for the embedding model, and tells whether there were any. */
export async function ensureVectorIndexes(store: EmbeddingStore): Promise<{ created: boolean }> {
  const client = await getRedisClient();
  const existingKeys = await client.ft._list();
  const missing = describeIndexes(store).filter(({ indexKey }) => !existingKeys.includes(indexKey));

  for (const { indexKey, keyPrefix, schema } of missing) {
    await client.ft.create(indexKey, schema, { ON: 'JSON', PREFIX: `${keyPrefix}:` });
    logInfo({ withStdOut: true }, `Redis index ${indexKey} created`);
  }
  return { created: missing.length > 0 };
}

/** Drops the indexes of the first versions, with their documents. */
export async function dropLegacyIndexes(): Promise<void> {
  const client = await getRedisClient();
  const existingKeys = await client.ft._list();

  for (const indexKey of LEGACY_INDEX_KEYS.filter((key) => existingKeys.includes(key))) {
    await client.ft.dropIndex(indexKey, { DD: true });
    logInfo({ withStdOut: true }, `Legacy Redis index ${indexKey} dropped`);
  }
}

function describeIndexes({ embeddingModel, embeddingSize }: EmbeddingStore) {
  const { knowledges, semanticCache } = vectorStoreKeys(embeddingModel, embeddingSize);
  return [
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
}

function textField(name: string) {
  return { AS: name, NOSTEM: true, SORTABLE: false, type: SCHEMA_FIELD_TYPE.TEXT } as const;
}

function vectorField(name: string, embeddingSize: number) {
  return {
    ALGORITHM: SCHEMA_VECTOR_FIELD_ALGORITHM.FLAT,
    AS: name,
    BLOCK_SIZE: VECTORS_PER_BLOCK,
    DIM: embeddingSize,
    DISTANCE_METRIC: 'L2',
    INITIAL_CAP: VECTORS_PER_BLOCK,
    type: SCHEMA_FIELD_TYPE.VECTOR,
    TYPE: 'FLOAT32',
  } as const;
}
