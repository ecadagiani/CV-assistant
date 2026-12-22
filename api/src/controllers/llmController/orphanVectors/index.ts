/** Deletes the vectors of Redis whose knowledge or semantic cache is gone from MongoDB. */
import { Types } from 'mongoose';

import type { VectorCollection } from '../../../infra/redis/index.ts';

import { deleteVectorDocuments, listVectorDocumentIds } from '../../../infra/redis/index.ts';
import KnowledgeModel from '../../../models/knowledge/index.ts';
import SemanticCacheModel from '../../../models/semanticCache/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';

const FIND_EXISTING_IDS: Record<VectorCollection, (ids: string[]) => Promise<unknown[]>> = {
  knowledges: (ids) => KnowledgeModel.distinct('_id', { _id: { $in: ids } }),
  semanticCache: (ids) => SemanticCacheModel.distinct('_id', { _id: { $in: ids } }),
};

// Longer than an embedding call: the OpenRouter SDK retries one for an hour, the OpenAI SDK for half an hour
const MIN_AGE_MS = 2 * 60 * 60 * 1000;

function isOldEnough(id: string): boolean {
  return Date.now() - new Types.ObjectId(id).getTimestamp().getTime() > MIN_AGE_MS;
}

/**
 * Deletes, for every embedding model, the Redis documents whose id is in no MongoDB document of the collection. Their
 * text would otherwise still reach the LLM.
 *
 * An id of less than 2 hours is kept: the admin writes the vector of a new knowledge before it saves the document, so
 * a knowledge being created looks like an orphan.
 *
 * @returns How many ids had their documents deleted.
 * @throws When MongoDB cannot be read: nothing is deleted then.
 */
export async function deleteOrphanVectors(collection: VectorCollection): Promise<number> {
  const ids = (await listVectorDocumentIds(collection)).filter(isOldEnough);
  const existingIds = new Set((await FIND_EXISTING_IDS[collection](ids)).map(String));
  const orphanIds = ids.filter((id) => !existingIds.has(id));
  for (const id of orphanIds) {
    await deleteVectorDocuments(collection, id);
  }
  void logInfo({ withStdOut: true }, `Orphan vectors deleted from Redis, ${collection}: ${String(orphanIds.length)}`);
  return orphanIds.length;
}
