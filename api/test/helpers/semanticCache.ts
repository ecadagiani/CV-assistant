/** Creates semantic cache entries for the integration tests, with the deterministic embeddings of fakeVectorStore.ts. */
import { MODEL_SIZE } from '../../src/constants.ts';
import { createSemanticCache } from '../../src/controllers/llmController/semanticCache/index.ts';
import { fakeEmbedding } from './fakeVectorStore.ts';

// The JSDoc of this JavaScript function types messageId as null (its default), while it takes an id.
type CacheEntryInput = {
  language: string;
  messageId?: unknown;
  model: string;
  modelSize: string;
  prompt: string;
  question: string;
  questionEmbedding: number[];
  response: string;
};
export const createCacheEntry = createSemanticCache as unknown as (
  entry: CacheEntryInput,
) => ReturnType<typeof createSemanticCache>;

export function newCache(question: string, response = 'An answer.') {
  return createCacheEntry({
    language: 'en',
    model: 'test-large-model',
    modelSize: MODEL_SIZE.LARGE,
    prompt: 'A prompt',
    question,
    questionEmbedding: fakeEmbedding(question),
    response,
  });
}
