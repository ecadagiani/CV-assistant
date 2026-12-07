/** Fills the Redis index of the current embedding model, after a change of the LLM_EMBEDDING_* settings. */
import { ensureVectorIndexes } from '../../../infra/redis/index.js';
import { getSettings } from '../../settingController/index.js';
import { reEmbedAllKnowledge } from '../knowledge/index.js';
import { reEmbedAllSemanticCache } from '../semanticCache/index.js';

/**
 * Creates the missing indexes of the LLM_EMBEDDING_MODEL setting, then embeds every knowledge and the question of
 * every semantic cache with it. The documents of the other models stay, so switching back costs nothing.
 *
 * @returns The tokens used to embed the knowledges and the semantic caches.
 */
export async function reindexEmbeddings(): Promise<{ knowledgeTokens: number; semanticCacheTokens: number }> {
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = (await getSettings(
    'LLM_EMBEDDING_MODEL',
    'LLM_EMBEDDING_SIZE',
  )) as {
    LLM_EMBEDDING_MODEL: string;
    LLM_EMBEDDING_SIZE: number;
  };
  await ensureVectorIndexes({ embeddingModel: LLM_EMBEDDING_MODEL, embeddingSize: LLM_EMBEDDING_SIZE });
  const knowledgeTokens = await reEmbedAllKnowledge();
  const semanticCacheTokens = await reEmbedAllSemanticCache();
  return { knowledgeTokens, semanticCacheTokens };
}
