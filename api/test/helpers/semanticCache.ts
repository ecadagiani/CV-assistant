/** Creates semantic cache entries for the integration tests, with the deterministic embeddings of fakeVectorStore.ts. */
import { MODEL_SIZE } from '../../src/constants.ts';
import { createSemanticCache } from '../../src/controllers/llmController/semanticCache/index.ts';
import { fakeEmbedding } from './fakeVectorStore.ts';

export function newCache(question: string, response = 'An answer.') {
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
