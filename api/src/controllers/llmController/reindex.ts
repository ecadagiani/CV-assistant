import { ensureVectorIndexes } from '../../infra/redis/vectorIndexes.ts';
import { getSettings } from '../settingController/index.ts';
import { getEmbedding } from './embedding.ts';
import { reEmbedAllKnowledge } from './knowledge.ts';
import { deleteOrphanVectors } from './orphanVectors.ts';
import { reEmbedAllSemanticCache } from './semanticCache.ts';

/**
 * Fills the Redis indexes of the current embedding model, after a change of the LLM_EMBEDDING_* settings, and returns
 * the tokens used. The indexes of the other models stay, for a change back.
 */
export async function reindexEmbeddings(): Promise<{ knowledgeTokens: number; semanticCacheTokens: number }> {
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = await getSettings('LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE');
  // the admin saves one setting at a time: between the two, the model and the size do not match
  const { embedding } = await getEmbedding('size check', LLM_EMBEDDING_MODEL);
  if (embedding.length !== LLM_EMBEDDING_SIZE) {
    throw new Error(
      `${LLM_EMBEDDING_MODEL} gives vectors of ${String(embedding.length)} dimensions, LLM_EMBEDDING_SIZE is ${String(LLM_EMBEDDING_SIZE)}: nothing reindexed`,
    );
  }

  await ensureVectorIndexes({ embeddingModel: LLM_EMBEDDING_MODEL, embeddingSize: LLM_EMBEDDING_SIZE });
  const knowledgeTokens = await reEmbedAllKnowledge();
  const semanticCacheTokens = await reEmbedAllSemanticCache();
  // last: a document deleted while its vector was computed has just got it back in Redis
  await deleteOrphanVectors('knowledges');
  await deleteOrphanVectors('semanticCache');
  return { knowledgeTokens, semanticCacheTokens };
}
