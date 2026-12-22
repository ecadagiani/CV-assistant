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

// Longer than any embedding call: the OpenAI SDK gives up after 3 attempts of 10 minutes
const MIN_AGE_MS = 60 * 60 * 1000;

function isOldEnough(id: string): boolean {
  return Date.now() - new Types.ObjectId(id).getTimestamp().getTime() > MIN_AGE_MS;
}

/**
 * Deletes, for every embedding model, the Redis documents whose id is in no MongoDB document of the collection. Their
 * text would otherwise still reach the LLM.
 *
 * Two rules keep the entries created meanwhile:
 * - The ids of Redis are listed before those of MongoDB are read. The chat and the sync save an entry in MongoDB, then
 *   write its vector: a vector already listed has its document in MongoDB. In the other order, an entry saved between
 *   the two reads would look like an orphan.
 * - An id of less than an hour is kept. The admin does the reverse for a new knowledge: it writes the vector, then
 *   saves the document, so no order of the two reads covers it.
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
