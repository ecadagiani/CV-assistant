/** The semantic cache itself: what it stores of an answer, and which cache a close question finds. */
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { MODEL_SIZE } from '../../src/constants.ts';
import {
  checkSemanticCache,
  createSemanticCache,
  getNearestSemanticCache,
} from '../../src/controllers/llmController/semanticCache.ts';
import { findNearestDocuments } from '../../src/infra/redis/vectorDocuments.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeEmbedding, storedVector } from './helpers/fakeVectorStore.ts';
import { createCache } from './helpers/semanticCache.ts';

useTestDatabase();

/** Redis finds this cache for the next question, at this distance. */
function scriptNearestCache(semanticCacheId: Types.ObjectId, distance: number): void {
  const nearest = [{ distance, semanticCacheId: String(semanticCacheId) }];
  vi.mocked(findNearestDocuments).mockResolvedValueOnce(nearest as never); // the mock ignores which fields are asked for
}

describe('a new answer', () => {
  it('should be stored in MongoDB, and the vector of its question in Redis', async () => {
    const messageId = new Types.ObjectId();

    const cache = await createSemanticCache({
      language: 'en',
      messageId,
      model: 'test-large-model',
      modelSize: MODEL_SIZE.LARGE,
      prompt: 'A prompt',
      question: 'What is the stored question?',
      questionEmbedding: [0.5, 0.5],
      response: 'This one.',
    });

    expect(cache.toObject()).toMatchObject({
      isVerified: false,
      queries: [{ distance: 0, message: messageId, question: 'What is the stored question?', wasUsed: true }],
      responses: [{ language: 'en', response: 'This one.' }],
      shouldUseCache: false,
    });
    expect(storedVector('semanticCache', cache._id)).toStrictEqual({
      semanticCacheId: String(cache._id),
      semanticCacheQuestion: 'What is the stored question?',
      semanticCacheVector: [0.5, 0.5],
    });
  });
});

describe('a question', () => {
  it('should find nothing when it is far from every cache', async () => {
    const question = 'A question nobody asked before';

    const { questionEmbedding, semanticCache, totalTokens } = await checkSemanticCache(question, 'en');

    expect(semanticCache).toBeNull();
    expect(questionEmbedding).toStrictEqual(fakeEmbedding(question));
    expect(totalTokens).toBe(5);
  });

  it('should find the closest cache when it is within LLM_SEMANTIC_CACHE_MAX_DISTANCE, 0.19', async () => {
    const cache = await createCache('Close enough?');
    scriptNearestCache(cache._id, 0.19);

    const { semanticCache } = await checkSemanticCache('A close question', 'en');

    expect(String(semanticCache?._id)).toBe(String(cache._id));
  });

  it('should find nothing when the closest cache is just beyond that distance', async () => {
    const cache = await createCache('Too far?');
    scriptNearestCache(cache._id, 0.2);

    const { semanticCache } = await checkSemanticCache('A close question', 'en');

    expect(semanticCache).toBeNull();
  });

  it.each([
    { language: 'en', shouldUseCache: false, wasUsed: false },
    { language: 'en', shouldUseCache: true, wasUsed: true },
    { language: 'fr', shouldUseCache: true, wasUsed: false }, // the only answer of the cache is in English
  ])(
    'should be recorded on the cache that it finds, wasUsed $wasUsed, when it is in $language and shouldUseCache is $shouldUseCache',
    async ({ language, shouldUseCache, wasUsed }) => {
      const cache = await createCache('Where is Robin based?');
      await SemanticCacheModel.updateOne({ _id: cache._id }, { shouldUseCache });
      const messageId = new Types.ObjectId();
      scriptNearestCache(cache._id, 0.1);

      await checkSemanticCache('Where does Robin live?', language, messageId);

      const saved = await SemanticCacheModel.findById(cache._id).lean();
      expect(saved?.queries[1]).toMatchObject({
        distance: 0.1,
        message: messageId,
        question: 'Where does Robin live?',
        wasUsed,
      });
    },
  );

  it('should find nothing, and delete the vector, when the cache is gone from MongoDB', async () => {
    const cache = await createCache('An orphan question?');
    await SemanticCacheModel.deleteOne({ _id: cache._id }); // unlike findOneAndDelete, it leaves the vector

    const { semanticCache } = await checkSemanticCache('An orphan question?', 'en');

    expect(semanticCache).toBeNull();
    expect(storedVector('semanticCache', cache._id)).toBeUndefined();
  });
});

describe('a cache', () => {
  it('should lose its vector when findOneAndDelete deletes it, as the admin does', async () => {
    const cache = await createCache('A deleted question?');

    await SemanticCacheModel.findOneAndDelete({ _id: cache._id });

    expect(storedVector('semanticCache', cache._id)).toBeUndefined();
  });

  it('should come before the farther ones in the list that the admin reads', async () => {
    const near = await createCache('Nearest entries test');
    const far = await createCache('zzz');

    const { nearest } = await getNearestSemanticCache('Nearest entries test', 50);

    const ids = nearest.map(({ _id }) => String(_id));
    expect(ids.indexOf(String(near._id))).toBeLessThan(ids.indexOf(String(far._id)));
    expect(nearest[0]?.score).toBe(0);
  });
});
