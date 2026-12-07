/** Embeddings of the knowledge base and of the semantic cache, with the LLM_EMBEDDING_MODEL setting. */
import type { EmbeddingResult } from '../providers/types.ts';

import { vectorStoreKeys } from '../../../infra/redis/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';
import { getSetting, getSettings } from '../../settingController/index.js';
import { getEmbeddingProvider, parseModelId } from '../providers/index.ts';

/**
 * Embeds the text.
 *
 * @param text - The text to embed.
 * @param modelId - The provider:model id of the embedding model; the LLM_EMBEDDING_MODEL setting when omitted.
 * @throws {Error} When the model id is invalid, names Anthropic, or the provider returns no embedding.
 */
export async function getEmbedding(text: string, modelId?: string): Promise<EmbeddingResult> {
  const { model, provider } = parseModelId(modelId ?? ((await getSetting('LLM_EMBEDDING_MODEL')) as string));
  const result = await getEmbeddingProvider(provider).embed(model, text);
  void logInfo({}, 'LLM embedding', { model, provider, totalTokens: result.totalTokens });
  return result;
}

/** The current embedding model and the Redis names of its vectors (see vectorStoreKeys). */
export async function getVectorStore(): Promise<{ model: string } & ReturnType<typeof vectorStoreKeys>> {
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = (await getSettings(
    'LLM_EMBEDDING_MODEL',
    'LLM_EMBEDDING_SIZE',
  )) as {
    LLM_EMBEDDING_MODEL: string;
    LLM_EMBEDDING_SIZE: number;
  };
  return { model: LLM_EMBEDDING_MODEL, ...vectorStoreKeys(LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE) };
}
