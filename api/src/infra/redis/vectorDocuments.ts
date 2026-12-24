import type { VectorCollection } from './vectorIndexes.ts';

import { validObjectId } from '../../utils/objectId.ts';
import { getRedisClient } from './client.ts';

/** Saves the document of a knowledge or a semantic cache, in place of the one it had. */
export async function saveVectorDocument(
  { keyPrefix }: { keyPrefix: string },
  mongoId: string,
  fields: Record<string, number[] | string>,
): Promise<void> {
  const client = await getRedisClient();
  await client.json.set(`${keyPrefix}:${mongoId}`, '$', fields);
}

export async function readVectorDocument(
  { keyPrefix }: { keyPrefix: string },
  mongoId: string,
): Promise<null | Record<string, unknown>> {
  const client = await getRedisClient();
  // as saveVectorDocument writes it
  return (await client.json.get(`${keyPrefix}:${mongoId}`)) as null | Record<string, unknown>;
}

/** Deletes the documents of a knowledge or a semantic cache, those of the former embedding models included. */
export async function deleteVectorDocuments(collection: VectorCollection, mongoId: string): Promise<void> {
  const keys = await findDocumentKeys(collection, mongoId);
  if (keys.length === 0) return; // DEL refuses an empty list
  const client = await getRedisClient();
  await client.del(keys);
}

/** Lists the MongoDB ids that have a document, whatever the embedding model. */
export async function listVectorDocumentIds(collection: VectorCollection): Promise<string[]> {
  const keys = await findDocumentKeys(collection, '*');
  const ids = new Set(keys.map((key) => validObjectId(key.split(':').at(-1))));
  return [...ids].filter((id) => id !== undefined);
}

/** Covers every embedding model. The format of the keys comes from `vectorStoreKeys`. */
async function findDocumentKeys(collection: VectorCollection, mongoId: string): Promise<string[]> {
  const client = await getRedisClient();
  const keys: string[] = [];
  for await (const page of client.scanIterator({ MATCH: `emb:*:${collection}:${mongoId}` })) keys.push(...page);
  return keys;
}

export type NearestQuery<Field extends string> = {
  indexKey: string;
  resultCount: number;
  /** The text fields to read in each document. */
  returnFields: Field[];
  /** The field that holds the vector of a document. */
  vectorField: string;
};

/** The fields asked for, with the squared L2 distance. */
export type NearestDocument<Field extends string> = { distance: number } & Record<Field, string>;

/**
 * Finds the documents whose vectors are the closest to an embedding, the closest first.
 *
 * @see https://redis.io/docs/latest/develop/ai/search-and-query/query/vector-search/
 */
export async function findNearestDocuments<Field extends string>(
  embedding: number[],
  { indexKey, resultCount, returnFields, vectorField }: NearestQuery<Field>,
): Promise<NearestDocument<Field>[]> {
  const client = await getRedisClient();
  const query = `*=>[KNN ${String(resultCount)} @${vectorField} $embedding AS score]`;
  const { documents } = await client.ft.search(indexKey, query, {
    DIALECT: 2,
    LIMIT: { from: 0, size: resultCount },
    PARAMS: { embedding: toFloat32Bytes(embedding) },
    RETURN: ['score', ...returnFields],
    SORTBY: { BY: 'score' },
  });
  // Redis gives every value as a string, the score included
  return documents.map(({ value: { score, ...fields } }) => ({
    ...(fields as Record<Field, string>),
    distance: Number(score),
  }));
}

function toFloat32Bytes(vector: number[]): Buffer {
  return Buffer.from(new Float32Array(vector).buffer);
}
