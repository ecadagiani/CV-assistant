/**
 * The embedding API and Redis Stack in memory, for the integration tests (see setup.ts).
 *
 * The same text always gets the same vector, so a question asked twice is found in the semantic cache. Two limits: an
 * anagram gets the same vector too, and a text without any letter from a to z gets the zero vector.
 */
import _ from 'lodash';

import type { NearestDocument, NearestQuery } from '../../../src/infra/redis/vectorDocuments.ts';
import type { VectorCollection } from '../../../src/infra/redis/vectorIndexes.ts';

type StoredDocument = Record<string, unknown>;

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

/** Measures the distance as the real indexes do: Redis Stack 7.4 gives 25 between [0,0] and [3,4]. */
export function fakeFindNearestDocuments<Field extends string>(
  embedding: number[],
  { indexKey, resultCount, returnFields, vectorField }: NearestQuery<Field>,
): Promise<NearestDocument<Field>[]> {
  // an index covers the keys of its own name (see vectorStoreKeys)
  const prefix = `${indexKey.replace(/^idx:/, 'emb:')}:`;
  const nearest = [...documents.entries()]
    .filter(([key, document]) => key.startsWith(prefix) && Array.isArray(document[vectorField]))
    .map(([, document]) => ({
      ...(_.pick(document, returnFields) as Record<Field, string>),
      distance: squaredDistance(embedding, document[vectorField] as number[]),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, resultCount);
  return Promise.resolve(nearest);
}

export function fakeDeleteVectorDocuments(collection: string, id: string): Promise<void> {
  for (const key of [...documents.keys()]) {
    if (key.startsWith('emb:') && key.endsWith(`:${collection}:${id}`)) documents.delete(key);
  }
  return Promise.resolve();
}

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

/** The key of the vector of a MongoDB document, with the default embedding model and size. */
function defaultKey(collection: VectorCollection, id: unknown): string {
  return `emb:openai:text-embedding-3-large:3072:${collection}:${String(id)}`;
}

/** What Redis holds of a MongoDB document. */
export function storedVector(collection: VectorCollection, id: unknown): StoredDocument | undefined {
  return documents.get(defaultKey(collection, id));
}

/** Makes Redis lose what it holds of a MongoDB document. */
export function loseVector(collection: VectorCollection, id: unknown): void {
  documents.delete(defaultKey(collection, id));
}
