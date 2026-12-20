/**
 * The knowledge base (src/controllers/llmController/knowledge/index.ts), in MongoDB and in the fake vector store of
 * test/helpers/fakeVectorStore.ts. The reindex of every embedding is in reindexEmbeddings.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding/index.ts';
import { getKnowledges, populateKnowledgeBase } from '../../src/controllers/llmController/knowledge/index.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { deleteVectorDocuments, querySimilarVectorByKNN, vectorStoreKeys } from '../../src/infra/redis/index.ts';
import Knowledge from '../../src/models/knowledge/index.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { fakeGetEmbedding, fakeRedisClient, storedKeys } from '../helpers/fakeVectorStore.ts';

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

    expect(result).toStrictEqual({
      created: 1,
      deleted: 0,
      deleteSkipped: false,
      errors: 0,
      totalTokens: 5,
      updated: 0,
    });
    const knowledge = await Knowledge.findOne({ key: 'test_new' });
    expect(await fakeRedisClient.json.get(`${KNOWLEDGES.keyPrefix}:${String(knowledge?._id)}`)).toMatchObject({
      knowledgeKey: 'test_new',
      knowledgeText: 'Robin owns a fictional cat.',
    });
  });

  it('keeps the old text and embedding of an edited knowledge, unless updateIfTextChanged is set', async () => {
    await populateKnowledgeBase([{ key: 'test_edit', text: 'Old text.' }]);

    const ignored = await populateKnowledgeBase([{ key: 'test_edit', text: 'New text.' }]);
    expect(ignored).toStrictEqual({
      created: 0,
      deleted: 0,
      deleteSkipped: false,
      errors: 0,
      totalTokens: 0,
      updated: 0,
    });
    expect((await Knowledge.findOne({ key: 'test_edit' }))?.text).toBe('Old text.');

    const updated = await populateKnowledgeBase([{ key: 'test_edit', text: 'New text.' }], {
      updateIfTextChanged: true,
    });
    const knowledge = await Knowledge.findOne({ key: 'test_edit' });
    expect(updated).toStrictEqual({
      created: 0,
      deleted: 0,
      deleteSkipped: false,
      errors: 0,
      totalTokens: 2,
      updated: 1,
    });
    expect(knowledge?.text).toBe('New text.');
    expect(await fakeRedisClient.json.get(`${KNOWLEDGES.keyPrefix}:${String(knowledge?._id)}`)).toMatchObject({
      knowledgeText: 'New text.',
    });
  });

  it('deletes the knowledges missing from the list, in MongoDB and in the store, only with deleteMissing', async () => {
    await populateKnowledgeBase([
      { key: 'test_kept', text: 'Kept.' },
      { key: 'test_removed', text: 'Removed.' },
    ]);
    const removed = await Knowledge.findOne({ key: 'test_removed' });
    const removedVector = `${KNOWLEDGES.keyPrefix}:${String(removed?._id)}`;
    const fixtures = await Knowledge.find({ key: { $not: /^test_/ } });
    const list = [...fixtures.map(({ key, text }) => ({ key, text: text ?? '' })), { key: 'test_kept', text: 'Kept.' }];

    expect((await populateKnowledgeBase(list)).deleted).toBe(0);
    expect((await populateKnowledgeBase(list, { deleteMissing: false })).deleted).toBe(0);
    expect(await Knowledge.exists({ key: 'test_removed' })).not.toBeNull();
    expect(storedKeys()).toContain(removedVector);

    const result = await populateKnowledgeBase(list, { deleteMissing: true });

    expect(result).toStrictEqual({
      created: 0,
      deleted: 1,
      deleteSkipped: false,
      errors: 0,
      totalTokens: 0,
      updated: 0,
    });
    expect(await Knowledge.exists({ key: 'test_removed' })).toBeNull();
    expect(storedKeys()).not.toContain(removedVector);
    expect(deleteVectorDocuments).toHaveBeenCalledExactlyOnceWith('knowledges', String(removed?._id));
    expect(await Knowledge.countDocuments()).toBe(6); // the five of the fixtures and test_kept
  });

  it('deletes nothing when an entry of the request fails, and says that the deletes were skipped', async () => {
    await populateKnowledgeBase([{ key: 'test_old', text: 'Renamed fact.' }]);
    const fixtures = await Knowledge.find({ key: { $not: /^test_/ } });
    const list = [
      ...fixtures.map(({ key, text }) => ({ key, text: text ?? '' })),
      { key: 'test_new', text: 'Failed.' },
    ];
    // the embedding provider fails for the renamed entry only
    vi.mocked(getEmbedding).mockImplementation((text) =>
      text === 'Failed.' ? Promise.reject(new Error('Provider down')) : fakeGetEmbedding(text),
    );

    const result = await populateKnowledgeBase(list, { deleteMissing: true });

    expect(result).toStrictEqual({
      created: 1,
      deleted: 0,
      deleteSkipped: true,
      errors: 1,
      totalTokens: 0,
      updated: 0,
    });
    expect(await Knowledge.exists({ key: 'test_old' })).not.toBeNull();
    expect(deleteVectorDocuments).not.toHaveBeenCalled();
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

  it('returns the nearest knowledges within the default count and maximum distance', async () => {
    await populateKnowledgeBase([{ key: 'test_cat', text: 'Robin owns a fictional cat.' }]);

    const { knowledges, totalTokens } = await getKnowledges({ question: 'Robin owns a fictional cat.' });

    expect(totalTokens).toBe(5);
    // the five of the fixtures and test_cat: fewer than LLM_KNOWLEDGE_COUNT, all within LLM_KNOWLEDGE_MAX_DISTANCE
    expect(knowledges).toHaveLength(6);
    expect(knowledges[0]).toMatchObject({ distance: 0, knowledgeText: 'Robin owns a fictional cat.' });
    expect(vi.mocked(querySimilarVectorByKNN)).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ resultCount: 30 }),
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
