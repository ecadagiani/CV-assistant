import type { EmbeddingResult } from './providers/types.ts';

import { vectorStoreKeys } from '../../infra/redis/vectorIndexes.ts';
import { logInfo } from '../../utils/logger.ts';
import { getSettings } from '../settingController/index.ts';
import { getEmbeddingProvider, parseModelId } from './providers/index.ts';

/** Embeds a text with a provider:model id. */
export async function getEmbedding(text: string, modelId: string): Promise<EmbeddingResult> {
  const { model, provider } = parseModelId(modelId);
  const result = await getEmbeddingProvider(provider).embed(model, text);
  logInfo({}, 'LLM embedding', { model, provider, totalTokens: result.totalTokens });
  return result;
}

/** The embedding model of the settings and the Redis names of its vectors, in one read: the admin can change it. */
export async function getVectorStore(): Promise<{ model: string } & ReturnType<typeof vectorStoreKeys>> {
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = await getSettings('LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE');
  return { model: LLM_EMBEDDING_MODEL, ...vectorStoreKeys(LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE) };
}
