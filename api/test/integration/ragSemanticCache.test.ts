/**
 * The semantic cache (src/controllers/llmController/semanticCache/index.ts), in MongoDB and in the fake vector store
 * of test/helpers/fakeVectorStore.ts. Default setting: LLM_SEMANTIC_CACHE_MAX_DISTANCE = 0.19, compared with
 * the score of Redis, the squared L2 distance.
 */
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { MODEL_SIZE } from '../../src/constants.ts';
import {
  addResponseToSemanticCache,
  checkSemanticCache,
  getNearestSemanticCache,
} from '../../src/controllers/llmController/semanticCache/index.ts';
import { querySimilarVectorByKNN, vectorStoreKeys } from '../../src/infra/redis/index.ts';
import SemanticCache from '../../src/models/semanticCache/index.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { fakeEmbedding, fakeRedisClient, storedKeys } from '../helpers/fakeVectorStore.ts';
import { createCacheEntry, newCache } from '../helpers/semanticCache.ts';

useTestDatabase();

// the Redis keys of the default LLM_EMBEDDING_MODEL setting
const { semanticCache: SEMANTIC_CACHE } = vectorStoreKeys('openai:text-embedding-3-large', 3072);

// The JSDoc of this JavaScript function types the KNN results as Redis documents, while it returns the documents' values.
const checkCache = checkSemanticCache as (
  question: string,
  messageId?: unknown,
) => ReturnType<typeof checkSemanticCache>;

/** Redis returns the score as a string, as the squared L2 distance. */
function scriptKnnResult(score: number, semanticCacheId: unknown): void {
  vi.mocked(querySimilarVectorByKNN).mockResolvedValueOnce([
    { score: String(score), semanticCacheId: String(semanticCacheId) },
  ] as never);
}

describe('semantic cache', () => {
  it('stores a new entry in MongoDB and its vector in the store', async () => {
    const messageId = new mongoose.Types.ObjectId();
    const cache = await createCacheEntry({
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
    expect(await fakeRedisClient.json.get(`${SEMANTIC_CACHE.keyPrefix}:${String(cache._id)}`)).toStrictEqual({
      semanticCacheId: String(cache._id),
      semanticCacheQuestion: 'What is the stored question?',
      semanticCacheVector: [0.5, 0.5],
    });
  });

  it('finds no entry when the store is far from the question', async () => {
    const result = await checkSemanticCache('A question nobody asked before');

    expect(result.semanticCache).toBeNull();
    expect(result.questionEmbedding).toStrictEqual(fakeEmbedding('A question nobody asked before'));
    expect(result.totalTokens).toBe(5);
  });

  it.each([
    [0.19, true],
    [0.2, false],
  ])('matches an entry at the distance %f: %s', async (score, matches) => {
    const cache = await newCache(`Distance ${String(score)}?`);
    scriptKnnResult(score, cache._id);

    const { semanticCache } = await checkSemanticCache('A close question');

    expect(semanticCache?._id.toString()).toBe(matches ? String(cache._id) : undefined);
  });

  it.each([
    [false, 'Where is Robin based?'],
    [true, 'Where does Robin come from?'],
  ])(
    'records a new close question in the queries of the entry, with the message, used: %s',
    async (shouldUseCache, cachedQuestion) => {
      const cache = await newCache(cachedQuestion);
      await SemanticCache.updateOne({ _id: cache._id }, { shouldUseCache });
      const messageId = new mongoose.Types.ObjectId();
      scriptKnnResult(0.1, cache._id);

      await checkCache('Where does Robin live?', messageId);

      const saved = await SemanticCache.findById(cache._id).lean();
      expect(saved?.queries[1]).toMatchObject({
        distance: 0.1,
        message: messageId,
        question: 'Where does Robin live?',
        wasUsed: shouldUseCache,
      });
    },
  );

  it('removes from the store a vector whose MongoDB entry was deleted', async () => {
    const cache = await newCache('An orphan question?');
    await SemanticCache.deleteOne({ _id: cache._id }); // deleteOne skips the findOneAndDelete hook

    const { semanticCache } = await checkSemanticCache('An orphan question?');

    expect(semanticCache).toBeNull();
    expect(storedKeys()).not.toContain(`${SEMANTIC_CACHE.keyPrefix}:${String(cache._id)}`);
  });

  it('removes the vector when the entry is deleted with findOneAndDelete, as the admin does', async () => {
    const cache = await newCache('A deleted question?');

    await SemanticCache.findOneAndDelete({ _id: cache._id });

    expect(storedKeys()).not.toContain(`${SEMANTIC_CACHE.keyPrefix}:${String(cache._id)}`);
  });

  it('adds an answer in a new language, and replaces the answer of a known language', async () => {
    const cache = await newCache('A multilingual question?', 'First answer.');

    await addResponseToSemanticCache({ language: 'fr', response: 'Réponse.', semanticCache: cache });
    await addResponseToSemanticCache({ language: 'en', response: 'Second answer.', semanticCache: cache });

    const saved = await SemanticCache.findById(cache._id).lean();
    expect(saved?.responses).toMatchObject([
      { language: 'en', response: 'Second answer.' },
      { language: 'fr', response: 'Réponse.' },
    ]);
  });

  it('lists the nearest entries, closest first', async () => {
    const near = await newCache('Nearest entries test');
    const far = await newCache('zzz');

    const { nearest } = (await getNearestSemanticCache('Nearest entries test', 50)) as {
      nearest: { _id: unknown; score: string }[];
    };

    const ids = nearest.map((entry) => String(entry._id));
    expect(ids.indexOf(String(near._id))).toBeLessThan(ids.indexOf(String(far._id)));
    expect(nearest[0]?.score).toBe('0');
  });
});
