/** Answers in the semantic cache, with the vector of their question (see fakeVectorStore.ts). */
import { vi } from 'vitest';

import type { SemanticCacheDocument } from '../../../src/models/semanticCache.ts';

import { MODEL_SIZE } from '../../../src/constants.ts';
import { createSemanticCache } from '../../../src/controllers/llmController/semanticCache.ts';
import { findNearestDocuments } from '../../../src/infra/redis/vectorDocuments.ts';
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

/** Redis finds these caches for the next question, at these distances. */
export function scriptNearestCaches(...nearest: { cache: SemanticCacheDocument; distance: number }[]): void {
  const found = nearest.map(({ cache, distance }) => ({ distance, semanticCacheId: String(cache._id) }));
  vi.mocked(findNearestDocuments).mockResolvedValueOnce(found as never); // the mock ignores which fields are asked for
}
