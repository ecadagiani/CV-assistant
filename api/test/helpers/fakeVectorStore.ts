/**
 * In-memory stand-in for the Redis Stack vector store and the embedding API, used by the
 * integration tests (see test/integration/setup.ts).
 *
 * - The fake embedding is deterministic: the same text always gives the same vector, so asking
 *   the same question twice hits the semantic cache, as it does in production.
 * - The fake KNN search ranks the stored JSON documents of the index as Redis Stack does with the
 *   L2 metric of the real indexes (src/infra/redis/index.ts): by squared Euclidean distance, returned
 *   as a string (checked on redis-stack 7.4: vectors [0,0] and [3,4] give the score "25"). The index
 *   'idx:<model>:<size>:<collection>' covers the keys 'emb:<model>:<size>:<collection>:*', as vectorStoreKeys names them.
 * - Limits: anagrams have the same embedding, and a text without a-z letters gives the zero vector.
 */

type StoredDocument = Record<string, unknown>;

type KnnOptions = {
  indexKey: string;
  resultCount?: number;
  returnFields: string[];
  vectorField: string;
};

const EMBEDDING_SIZE = 26;

const documents = new Map<string, StoredDocument>();

/** Letter frequencies of the text, normalized to length 1. */
export function fakeEmbedding(text: string): number[] {
  const counts = Array.from({ length: EMBEDDING_SIZE }, () => 0);
  for (const char of text.toLowerCase()) {
    const index = char.charCodeAt(0) - 'a'.charCodeAt(0);
    if (index >= 0 && index < EMBEDDING_SIZE) counts[index] = (counts[index] ?? 0) + 1;
  }
  const norm = Math.hypot(...counts) || 1;
  return counts.map((count) => count / norm);
}

export function fakeGetEmbedding(text: string): Promise<{ embedding: number[]; totalTokens: number }> {
  return Promise.resolve({ embedding: fakeEmbedding(text), totalTokens: text.split(' ').length });
}

function squaredDistance(a: number[], b: number[]): number {
  return a.reduce((sum, value, index) => sum + (value - (b[index] ?? 0)) ** 2, 0);
}

function copy(document: StoredDocument): StoredDocument {
  return JSON.parse(JSON.stringify(document)) as StoredDocument;
}

export const fakeRedisClient = {
  del(key: string): Promise<number> {
    return Promise.resolve(documents.delete(key) ? 1 : 0);
  },
  json: {
    get(key: string): Promise<null | StoredDocument> {
      const document = documents.get(key);
      return Promise.resolve(document ? copy(document) : null);
    },
    set(key: string, _path: string, value: StoredDocument): Promise<string> {
      // RedisJSON stores JSON: an ObjectId comes back as a string, nothing is kept by reference
      documents.set(key, copy(value));
      return Promise.resolve('OK');
    },
  },
};

/** Same contract as querySimilarVectorByKNN of src/infra/redis/index.ts: the nearest documents first, with their score. */
export function fakeQuerySimilarVectorByKNN(
  embedding: number[],
  { indexKey, resultCount = 5, returnFields, vectorField }: KnnOptions,
): Promise<Record<string, unknown>[]> {
  const prefix = `${indexKey.replace(/^idx:/, 'emb:')}:`;
  const results = [...documents.entries()]
    .filter(([key, document]) => key.startsWith(prefix) && Array.isArray(document[vectorField]))
    .map(([, document]) => ({
      fields: Object.fromEntries(returnFields.map((field) => [field, document[field]])),
      score: squaredDistance(embedding, document[vectorField] as number[]),
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, resultCount);
  return Promise.resolve(results.map(({ fields, score }) => ({ ...fields, score: String(score) })));
}

/** Same contract as deleteVectorDocuments of src/infra/redis/index.ts: the document of every embedding model. */
export function fakeDeleteVectorDocuments(collection: string, id: string): Promise<void> {
  for (const key of [...documents.keys()]) {
    if (key.startsWith('emb:') && key.endsWith(`:${collection}:${id}`)) documents.delete(key);
  }
  return Promise.resolve();
}

/** Same contract as listVectorDocumentIds of src/infra/redis/index.ts: each id once, whatever the embedding model. */
export function fakeListVectorDocumentIds(collection: string): Promise<string[]> {
  const ids = storedKeys().flatMap((key) => {
    const [id = '', keyCollection] = key.split(':').toReversed();
    return key.startsWith('emb:') && keyCollection === collection && /^[\da-f]{24}$/.test(id) ? [id] : [];
  });
  return Promise.resolve([...new Set(ids)]);
}

export function storedKeys(): string[] {
  return [...documents.keys()];
}
