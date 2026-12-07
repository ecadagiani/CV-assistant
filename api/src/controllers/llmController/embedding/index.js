import { getSetting } from '../../settingController/index.js';
import { openAiClient } from '../openai/index.js';

// https://redis.io/learn/howtos/solutions/vector/getting-started-vector

/**
 * Generates an embedding for the given text using the specified model.
 *
 * @param {string} text - The text to generate an embedding for.
 * @param {string} [model=OPENAI_EMBEDDING_MODEL] - The model to use for generating the embedding.
 * @returns {Promise<{embedding: number[], totalTokens: number} | Object>} - An object containing the embedding and the total number of tokens used, or undefined if no embedding was generated.
 */
export async function getEmbedding(text, model = null) {
  const OPENAI_EMBEDDING_MODEL = await getSetting('OPENAI_EMBEDDING_MODEL');
  if (model === null) {
    model = OPENAI_EMBEDDING_MODEL;
  }

  const response = await openAiClient.embeddings.create({
    encoding_format: 'float',
    input: text,
    model,
  });
  if (response?.data?.length === 0) {
    return {};
  }

  return { embedding: response.data[0]?.embedding, totalTokens: response.usage?.total_tokens };
}
