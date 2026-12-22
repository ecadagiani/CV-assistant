/** Fills the Redis index of the current embedding model, after a change of the LLM_EMBEDDING_* settings. */
import { ensureVectorIndexes } from '../../../infra/redis/index.ts';
import { getSettings } from '../../settingController/index.ts';
import { getEmbedding } from '../embedding/index.ts';
import { reEmbedAllKnowledge } from '../knowledge/index.ts';
import { deleteOrphanVectors } from '../orphanVectors/index.ts';
import { reEmbedAllSemanticCache } from '../semanticCache/index.ts';

/**
 * Creates the missing indexes of the LLM_EMBEDDING_MODEL and LLM_EMBEDDING_SIZE settings, then embeds every knowledge
 * and the question of every semantic cache with that model. The indexes of the other models stay as they are, except
 * for the vectors whose knowledge or semantic cache is gone from MongoDB: they are deleted for every model.
 *
 * @returns The tokens used to embed the knowledges and the semantic caches.
 * @throws {Error} Before creating anything, when the vectors of the model do not have LLM_EMBEDDING_SIZE dimensions:
 *   the admin saves one setting at a time, so a switch to a model of another size fails until both are saved.
 */
export async function reindexEmbeddings(): Promise<{ knowledgeTokens: number; semanticCacheTokens: number }> {
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = await getSettings('LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE');
  const { embedding } = await getEmbedding('size check', LLM_EMBEDDING_MODEL);
  if (embedding.length !== LLM_EMBEDDING_SIZE) {
    throw new Error(
      `${LLM_EMBEDDING_MODEL} gives vectors of ${String(embedding.length)} dimensions, LLM_EMBEDDING_SIZE is ${String(LLM_EMBEDDING_SIZE)}: nothing reindexed`,
    );
  }
  await ensureVectorIndexes({ embeddingModel: LLM_EMBEDDING_MODEL, embeddingSize: LLM_EMBEDDING_SIZE });
  const knowledgeTokens = await reEmbedAllKnowledge();
  const semanticCacheTokens = await reEmbedAllSemanticCache();
  // After the embeddings: one deleted while its vector was computed has just been written back in Redis
  await deleteOrphanVectors('knowledges');
  await deleteOrphanVectors('semanticCache');
  return { knowledgeTokens, semanticCacheTokens };
}
