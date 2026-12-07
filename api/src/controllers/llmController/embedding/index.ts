/** Embeddings of the knowledge base and of the semantic cache, with the LLM_EMBEDDING_MODEL setting. */
import type { EmbeddingResult } from '../providers/types.ts';

import { vectorStoreKeys } from '../../../infra/redis/index.js';
import { getSetting } from '../../settingController/index.js';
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
  return getEmbeddingProvider(provider).embed(model, text);
}

/** The current embedding model and the Redis names of its vectors (see vectorStoreKeys). */
export async function getVectorStore(): Promise<{ model: string } & ReturnType<typeof vectorStoreKeys>> {
  const model = (await getSetting('LLM_EMBEDDING_MODEL')) as string;
  return { model, ...vectorStoreKeys(model) };
}
