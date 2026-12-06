/**
 * In-memory stand-in for the Redis Stack vector store and the embedding API, used by the
 * integration tests (see test/integration/setup.ts).
 *
 * - The fake embedding is deterministic: the same text always gives the same vector, so asking
 *   the same question twice hits the semantic cache, as it does in production.
 * - The fake KNN search ranks the stored JSON documents of the index by L2 distance, the metric of
 *   the real indexes (src/redisClient.js).
 */

type StoredDocument = Record<string, unknown>;

interface KnnOptions {
  indexKey: string;
  resultCount?: number;
  returnFields: string[];
  vectorField: string;
}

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

function distance(a: number[], b: number[]): number {
  return Math.hypot(...a.map((value, index) => value - (b[index] ?? 0)));
}

export const fakeRedisClient = {
  del(key: string): Promise<number> {
    return Promise.resolve(documents.delete(key) ? 1 : 0);
  },
  json: {
    get(key: string): Promise<null | StoredDocument> {
      return Promise.resolve(documents.get(key) ?? null);
    },
    set(key: string, _path: string, value: StoredDocument): Promise<string> {
      // RedisJSON stores JSON: an ObjectId comes back as a string, nothing is kept by reference
      documents.set(key, JSON.parse(JSON.stringify(value)) as StoredDocument);
      return Promise.resolve('OK');
    },
  },
};

/** Same contract as querySimilarVectorByKNN of src/redisClient.js: the nearest documents first, with their score. */
export function fakeQuerySimilarVectorByKNN(
  embedding: number[],
  { indexKey, resultCount = 5, returnFields, vectorField }: KnnOptions,
): Promise<Record<string, unknown>[]> {
  // 'idx:knowledges' indexes the keys 'knowledges:*', 'idx:semanticCache' the keys 'semanticCache:*'
  const prefix = `${indexKey.replace(/^idx:/, '')}:`;
  const results = [...documents.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .map(([, document]) => {
      const fields = Object.fromEntries(returnFields.map((field) => [field, document[field]]));
      return { ...fields, score: distance(embedding, document[vectorField] as number[]) };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, resultCount);
  return Promise.resolve(results);
}

export function storedKeys(): string[] {
  return [...documents.keys()];
}
