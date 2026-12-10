/**
 * The knowledge base (src/controllers/llmController/knowledge/index.ts) and the reindex of every embedding
 * (src/controllers/llmController/reindex/index.ts), in MongoDB and in the fake vector store of
 * test/helpers/fakeVectorStore.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getKnowledges, populateKnowledgeBase } from '../../src/controllers/llmController/knowledge/index.ts';
import { reindexEmbeddings } from '../../src/controllers/llmController/reindex/index.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { ensureVectorIndexes, querySimilarVectorByKNN, vectorStoreKeys } from '../../src/infra/redis/index.ts';
import Knowledge from '../../src/models/knowledge/index.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { fakeRedisClient, storedKeys } from '../helpers/fakeVectorStore.ts';
import { newCache } from '../helpers/semanticCache.ts';

useTestDatabase();

// the Redis keys of the default LLM_EMBEDDING_MODEL setting
const { knowledges: KNOWLEDGES } = vectorStoreKeys('openai:text-embedding-3-large', 3072);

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

    const { knowledges, totalTokens } = await getKnowledges({ question: 'Robin owns a fictional cat.' });

    expect(totalTokens).toBe(5);
    expect(knowledges).toHaveLength(6); // the five of the fixtures and test_cat, fewer than LLM_KNOWLEDGE_COUNT
    expect(knowledges[0]).toMatchObject({ distance: 0, knowledgeText: 'Robin owns a fictional cat.' });
    expect(vi.mocked(querySimilarVectorByKNN)).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ resultCount: 10 }),
    );
  });

  it('returns at most the given count of knowledges', async () => {
    expect((await getKnowledges({ question: 'Anything', resultCount: 2 })).knowledges).toHaveLength(2);
  });

  it('returns only the knowledges within LLM_KNOWLEDGE_MAX_DISTANCE, possibly none', async () => {
    await populateKnowledgeBase([{ key: 'test_cat', text: 'Robin owns a fictional cat.' }]);
    // getAllSettings() is the live cache that getSetting reads
    const settings = (await getAllSettings()) as { LLM_KNOWLEDGE_MAX_DISTANCE?: unknown };
    const previous = settings.LLM_KNOWLEDGE_MAX_DISTANCE;
    settings.LLM_KNOWLEDGE_MAX_DISTANCE = 0.001;
    try {
      const { knowledges } = await getKnowledges({ question: 'Robin owns a fictional cat.' });
      expect(knowledges).toStrictEqual([
        { distance: 0, knowledgeId: expect.any(String) as unknown, knowledgeText: 'Robin owns a fictional cat.' },
      ]);
      expect((await getKnowledges({ question: 'zzz' })).knowledges).toStrictEqual([]);
    } finally {
      settings.LLM_KNOWLEDGE_MAX_DISTANCE = previous;
    }
  });

  it('keeps the knowledges within an LLM_KNOWLEDGE_MAX_DISTANCE between the nearest ones, and drops the farther ones', async () => {
    const question = 'Where does Robin live?';
    const all = (await getKnowledges({ maxDistance: 0, question })).knowledges;
    const [first, second, third] = all.map(({ distance }) => distance);
    expect(second).toBeLessThan(third ?? 0); // the fixtures give distinct distances, so a threshold falls between
    const threshold = ((second ?? 0) + (third ?? 0)) / 2;

    const settings = (await getAllSettings()) as { LLM_KNOWLEDGE_MAX_DISTANCE?: unknown };
    const previous = settings.LLM_KNOWLEDGE_MAX_DISTANCE;
    settings.LLM_KNOWLEDGE_MAX_DISTANCE = threshold;
    try {
      const { knowledges } = await getKnowledges({ question });

      expect(first).toBeLessThan(threshold);
      expect(knowledges).toStrictEqual(all.slice(0, 2));
    } finally {
      settings.LLM_KNOWLEDGE_MAX_DISTANCE = previous;
    }
  });

  it('needs a question or its embedding', async () => {
    await expect(getKnowledges({})).rejects.toThrow('Question or questionEmbedding must be provided');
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
