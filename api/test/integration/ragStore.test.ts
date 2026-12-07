/**
 * The RAG stores: the semantic cache (src/controllers/llmController/semanticCache/index.js) and the
 * knowledge base (src/controllers/llmController/knowledge/index.js), in MongoDB and in the fake vector store of
 * test/helpers/fakeVectorStore.ts. Default setting: LLM_SEMANTIC_CACHE_MAX_DISTANCE = 0.19, compared with
 * the score of Redis, the squared L2 distance.
 */
import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MODEL_SIZE } from '../../src/constants.js';
import { getKnowledges, populateKnowledgeBase } from '../../src/controllers/llmController/knowledge/index.js';
import { reindexEmbeddings } from '../../src/controllers/llmController/reindex/index.ts';
import {
  addResponseToSemanticCache,
  checkSemanticCache,
  createSemanticCache,
  getNearestSemanticCache,
} from '../../src/controllers/llmController/semanticCache/index.js';
import { getAllSettings } from '../../src/controllers/settingController/index.js';
import { ensureVectorIndexes, querySimilarVectorByKNN, vectorStoreKeys } from '../../src/infra/redis/index.js';
import Knowledge from '../../src/models/knowledge/index.js';
import SemanticCache from '../../src/models/semanticCache/index.js';
import { useTestDatabase } from '../helpers/database.ts';
import { fakeEmbedding, fakeRedisClient, storedKeys } from '../helpers/fakeVectorStore.ts';

useTestDatabase();

// the Redis keys of the default LLM_EMBEDDING_MODEL setting
const { knowledges: KNOWLEDGES, semanticCache: SEMANTIC_CACHE } = vectorStoreKeys(
  'openai:text-embedding-3-large',
  3072,
);

// The JSDoc of these JavaScript functions types messageId as null (its default) and the KNN results
// as Redis documents, while the functions take an id and return the documents' values.
interface CacheEntryInput {
  language: string;
  messageId?: unknown;
  model: string;
  modelSize: string;
  prompt: string;
  question: string;
  questionEmbedding: number[];
  response: string;
}
const createCacheEntry = createSemanticCache as unknown as (
  entry: CacheEntryInput,
) => ReturnType<typeof createSemanticCache>;
const findKnowledges = getKnowledges as unknown as (query: {
  question?: string;
  questionEmbedding?: number[];
  resultCount?: number;
}) => ReturnType<typeof getKnowledges>;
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

function newCache(question: string, response = 'An answer.') {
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

  it('removes the vector when the entry is deleted with findOneAndDelete, as AdminJS does', async () => {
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

/** Removes the knowledges the tests added, so that each test starts from the five of the fixtures. */
async function removeTestKnowledges(): Promise<void> {
  const added = await Knowledge.find({ key: /^test_/ });
  await Promise.all(added.map((knowledge) => fakeRedisClient.del(`${KNOWLEDGES.keyPrefix}:${String(knowledge._id)}`)));
  await Knowledge.deleteMany({ key: /^test_/ });
}

describe('knowledge base', () => {
  beforeEach(removeTestKnowledges);

  it('holds the five knowledges of the fixtures after startup', async () => {
    expect(await Knowledge.countDocuments()).toBe(5);
    expect(storedKeys().filter((key) => key.startsWith(`${KNOWLEDGES.keyPrefix}:`))).toHaveLength(5);
  });

  it('creates a new knowledge and embeds it', async () => {
    const result = await populateKnowledgeBase([{ key: 'test_new', text: 'Robin owns a fictional cat.' }]);

    expect(result).toStrictEqual({ created: 1, errors: 0, totalTokens: 5, updated: 0 });
    const knowledge = await Knowledge.findOne({ key: 'test_new' });
    expect(await fakeRedisClient.json.get(`${KNOWLEDGES.keyPrefix}:${String(knowledge?._id)}`)).toMatchObject({
      knowledgeKey: 'test_new',
      knowledgeText: 'Robin owns a fictional cat.',
    });
  });

  it('keeps the old text and embedding of an edited knowledge, unless updateIfTextChanged is set', async () => {
    await populateKnowledgeBase([{ key: 'test_edit', text: 'Old text.' }]);

    const ignored = await populateKnowledgeBase([{ key: 'test_edit', text: 'New text.' }]);
    expect(ignored).toStrictEqual({ created: 0, errors: 0, totalTokens: 0, updated: 0 });
    expect((await Knowledge.findOne({ key: 'test_edit' }))?.text).toBe('Old text.');

    const updated = await populateKnowledgeBase([{ key: 'test_edit', text: 'New text.' }], {
      updateIfTextChanged: true,
    });
    const knowledge = await Knowledge.findOne({ key: 'test_edit' });
    expect(updated).toStrictEqual({ created: 0, errors: 0, totalTokens: 2, updated: 1 });
    expect(knowledge?.text).toBe('New text.');
    expect(await fakeRedisClient.json.get(`${KNOWLEDGES.keyPrefix}:${String(knowledge?._id)}`)).toMatchObject({
      knowledgeText: 'New text.',
    });
  });

  it('embeds again a knowledge missing from the store, or every knowledge with forceEmbedding', async () => {
    await populateKnowledgeBase([{ key: 'test_embed', text: 'Embedded text.' }]);
    const knowledge = await Knowledge.findOne({ key: 'test_embed' });
    await fakeRedisClient.del(`${KNOWLEDGES.keyPrefix}:${String(knowledge?._id)}`);

    expect((await populateKnowledgeBase([{ key: 'test_embed', text: 'Embedded text.' }])).totalTokens).toBe(2);
    expect(
      (await populateKnowledgeBase([{ key: 'test_embed', text: 'Embedded text.' }], { forceEmbedding: true }))
        .totalTokens,
    ).toBe(2);
  });

  it('rejects when a knowledge has no key or no text, while the valid ones already started are still written', async () => {
    await expect(
      populateKnowledgeBase([
        { key: 'test_valid', text: 'Valid.' },
        { key: '', text: 'No key.' },
      ]),
    ).rejects.toThrow('Invalid knowledge');

    // characterization: the call rejects, but the valid knowledge finishes in the background
    await vi.waitFor(
      async () => {
        const knowledge = await Knowledge.findOne({ key: 'test_valid' });
        expect(storedKeys()).toContain(`${KNOWLEDGES.keyPrefix}:${String(knowledge?._id)}`);
      },
      { timeout: 5000 },
    );
  });

  it('returns the nearest knowledges, as many as LLM_KNOWLEDGE_COUNT by default', async () => {
    await populateKnowledgeBase([{ key: 'test_cat', text: 'Robin owns a fictional cat.' }]);

    const { knowledges, totalTokens } = await findKnowledges({ question: 'Robin owns a fictional cat.' });

    expect(totalTokens).toBe(5);
    expect(knowledges).toHaveLength(6); // the five of the fixtures and test_cat, fewer than LLM_KNOWLEDGE_COUNT
    expect(knowledges[0]).toMatchObject({ knowledgeText: 'Robin owns a fictional cat.', score: '0' });
    expect(vi.mocked(querySimilarVectorByKNN)).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ resultCount: 10 }),
    );
  });

  it('returns at most the given count of knowledges', async () => {
    expect((await findKnowledges({ question: 'Anything', resultCount: 2 })).knowledges).toHaveLength(2);
  });

  it('needs a question or its embedding', async () => {
    await expect(findKnowledges({})).rejects.toThrow('Question or questionEmbedding must be provided');
  });

  it('removes the vector when a knowledge is deleted with findOneAndDelete', async () => {
    await populateKnowledgeBase([{ key: 'test_delete', text: 'To delete.' }]);
    const knowledge = await Knowledge.findOne({ key: 'test_delete' });

    await Knowledge.findOneAndDelete({ key: 'test_delete' });

    expect(storedKeys()).not.toContain(`${KNOWLEDGES.keyPrefix}:${String(knowledge?._id)}`);
  });
});

describe('reindexEmbeddings', () => {
  it('embeds every knowledge and every semantic cache question into the store of the model and size', async () => {
    const cache = await newCache('Is Robin fictional?');
    const knowledge = await Knowledge.findOne({ key: 'identity' });
    // the fake embeddings have 26 dimensions; getAllSettings() is the live cache that getSetting reads
    const settings = (await getAllSettings()) as { LLM_EMBEDDING_SIZE?: unknown };
    const previousSize = settings.LLM_EMBEDDING_SIZE;
    settings.LLM_EMBEDDING_SIZE = 26;
    const store = vectorStoreKeys('openai:text-embedding-3-large', 26);
    try {
      const tokens = await reindexEmbeddings();

      expect(ensureVectorIndexes).toHaveBeenCalledWith({
        embeddingModel: 'openai:text-embedding-3-large',
        embeddingSize: 26,
      });
      expect(await fakeRedisClient.json.get(`${store.semanticCache.keyPrefix}:${String(cache._id)}`)).toMatchObject({
        semanticCacheQuestion: 'Is Robin fictional?',
      });
      expect(await fakeRedisClient.json.get(`${store.knowledges.keyPrefix}:${String(knowledge?._id)}`)).toMatchObject({
        knowledgeKey: 'identity',
      });
      expect(tokens.knowledgeTokens).toBeGreaterThan(0);
      expect(tokens.semanticCacheTokens).toBeGreaterThan(0);
    } finally {
      settings.LLM_EMBEDDING_SIZE = previousSize;
    }
  });

  it('reindexes nothing when LLM_EMBEDDING_SIZE is not the size of the vectors of the model', async () => {
    await expect(reindexEmbeddings()).rejects.toThrow('LLM_EMBEDDING_SIZE is 3072: nothing reindexed');
    expect(ensureVectorIndexes).not.toHaveBeenCalled();
  });
});
