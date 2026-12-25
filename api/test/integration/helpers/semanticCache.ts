/** Answers in the semantic cache, with the vector of their question (see fakeVectorStore.ts). */
import { MODEL_SIZE } from '../../../src/constants.ts';
import { createSemanticCache } from '../../../src/controllers/llmController/semanticCache.ts';
import { SemanticCacheModel } from '../../../src/models/semanticCache.ts';
import { fakeEmbedding } from './fakeVectorStore.ts';

/** Stores an answer in English to a question, as the chat does after the LLM wrote it. */
export function createCache(question: string, response = 'An answer.') {
  return createSemanticCache({
    language: 'en',
    model: 'test-large-model',
    modelSize: MODEL_SIZE.LARGE,
    prompt: 'A prompt',
    question,
    questionEmbedding: fakeEmbedding(question),
    response,
  });
}

/** Approves the answer to a question, as the admin does after a review: the chat can now give it again. */
export async function approveCache(question: string): Promise<void> {
  await SemanticCacheModel.updateOne({ question }, { isVerified: true, shouldUseCache: true });
}
