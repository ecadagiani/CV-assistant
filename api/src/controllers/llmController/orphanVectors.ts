import { Types } from 'mongoose';

import type { VectorCollection } from '../../infra/redis/vectorIndexes.ts';

import { deleteVectorDocuments, listVectorDocumentIds } from '../../infra/redis/vectorDocuments.ts';
import { KnowledgeModel } from '../../models/knowledge.ts';
import { SemanticCacheModel } from '../../models/semanticCache.ts';
import { logInfo } from '../../utils/logger.ts';

const FIND_EXISTING_IDS: Record<VectorCollection, (ids: string[]) => Promise<unknown[]>> = {
  knowledges: (ids) => KnowledgeModel.distinct('_id', { _id: { $in: ids } }),
  semanticCache: (ids) => SemanticCacheModel.distinct('_id', { _id: { $in: ids } }),
};

/**
 * The admin embeds a new knowledge before it saves the document, so a vector can be ahead of MongoDB by an embedding
 * call: up to an hour, with the retries of the OpenRouter SDK.
 */
const MIN_AGE_MS = 2 * 60 * 60 * 1000;

/**
 * Deletes from Redis, for every embedding model, the vectors whose knowledge or semantic cache is gone from MongoDB:
 * their text would still reach the LLM. Returns how many ids were gone.
 */
export async function deleteOrphanVectors(collection: VectorCollection): Promise<number> {
  const ids = (await listVectorDocumentIds(collection)).filter(isOldEnough);
  const existingIds = new Set((await FIND_EXISTING_IDS[collection](ids)).map(String));
  const orphanIds = ids.filter((id) => !existingIds.has(id));
  for (const id of orphanIds) {
    await deleteVectorDocuments(collection, id);
  }
  logInfo({ withStdOut: true }, `Orphan vectors deleted from Redis, ${collection}: ${String(orphanIds.length)}`);
  return orphanIds.length;
}

function isOldEnough(id: string): boolean {
  return Date.now() - new Types.ObjectId(id).getTimestamp().getTime() > MIN_AGE_MS;
}
