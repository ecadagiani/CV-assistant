/**
 * The sync of the knowledge base with a list of entries, as the start of the API and POST /api/llm/populate_knowledges run
 * it: texts in MongoDB, vectors in Redis. The text that it embeds is in ragKnowledgeVectors.test.ts.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { deleteVectorDocuments } from '../../src/infra/redis/vectorDocuments.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeGetEmbedding, loseVector, storedKeys, storedVector } from './helpers/fakeVectorStore.ts';
import { deleteTestEntries } from './helpers/knowledgeBase.ts';

useTestDatabase();

/** What a sync returns when the base already has the whole list. */
const NOTHING_DONE = {
  created: 0,
  deleted: 0,
  deletedOrphanVectors: 0,
  deleteSkipped: false,
  errors: 0,
  totalTokens: 0,
  updated: 0,
};

function findEntry(key: string) {
  return KnowledgeModel.findOne({ key }).lean();
}

/** The list that the base already has. */
async function listEntries(): Promise<{ key: string; text: string }[]> {
  const entries = await KnowledgeModel.find();
  return entries.map(({ key, text }) => ({ key, text: text ?? '' }));
}

describe('the sync of the knowledge base', () => {
  afterEach(deleteTestEntries);

  it('should add the five entries of the fixtures, with their vectors, when the API starts', async () => {
    expect(await KnowledgeModel.countDocuments()).toBe(5);
    expect(storedKeys().filter((key) => key.includes(':knowledges:'))).toHaveLength(5);
  });

  it('should add an entry, with its vector, when the base lacks it', async () => {
    const result = await populateKnowledgeBase([{ key: 'test_new', text: 'Robin owns a fictional cat.' }]);

    // the fake embeddings cost a token a word
    expect(result).toStrictEqual({ ...NOTHING_DONE, created: 1, totalTokens: 5 });
    const entry = await findEntry('test_new');
    expect(storedVector('knowledges', entry?._id)).toMatchObject({
      knowledgeKey: 'test_new',
      knowledgeText: 'Robin owns a fictional cat.',
    });
  });

  it('should change the text of an entry, and its vector, only with updateIfTextChanged', async () => {
    await populateKnowledgeBase([{ key: 'test_edit', text: 'Old text.' }]);
    const list = [{ key: 'test_edit', text: 'New text.' }];

    expect(await populateKnowledgeBase(list)).toStrictEqual(NOTHING_DONE);
    expect(await findEntry('test_edit')).toMatchObject({ text: 'Old text.' });

    const result = await populateKnowledgeBase(list, { updateIfTextChanged: true });

    // the fake embeddings cost a token a word
    expect(result).toStrictEqual({ ...NOTHING_DONE, totalTokens: 2, updated: 1 });
    const entry = await findEntry('test_edit');
    expect(entry?.text).toBe('New text.');
    expect(storedVector('knowledges', entry?._id)).toMatchObject({ knowledgeText: 'New text.' });
  });

  it('should delete an entry that the list lacks, and its vector, only with deleteMissing', async () => {
    const list = [...(await listEntries()), { key: 'test_kept', text: 'Kept.' }];
    await populateKnowledgeBase([...list, { key: 'test_removed', text: 'Removed.' }]);
    const removed = await findEntry('test_removed');

    expect((await populateKnowledgeBase(list)).deleted).toBe(0);
    expect((await populateKnowledgeBase(list, { deleteMissing: false })).deleted).toBe(0);
    expect(await findEntry('test_removed')).not.toBeNull();
    expect(storedVector('knowledges', removed?._id)).toBeDefined();

    const result = await populateKnowledgeBase(list, { deleteMissing: true });

    expect(result).toStrictEqual({ ...NOTHING_DONE, deleted: 1 });
    expect(await findEntry('test_removed')).toBeNull();
    expect(storedVector('knowledges', removed?._id)).toBeUndefined();
    expect(deleteVectorDocuments).toHaveBeenCalledExactlyOnceWith('knowledges', String(removed?._id));
    expect(await KnowledgeModel.countDocuments()).toBe(6); // the five of the fixtures, and test_kept
  });

  it('should delete nothing, and say so, when an entry of the list fails', async () => {
    const fixtures = await listEntries();
    await populateKnowledgeBase([{ key: 'test_old', text: 'Renamed fact.' }]);
    vi.mocked(getEmbedding).mockImplementation((text) =>
      text === 'Failed.' ? Promise.reject(new Error('Provider down')) : fakeGetEmbedding(text),
    );

    const list = [...fixtures, { key: 'test_new', text: 'Failed.' }];
    const result = await populateKnowledgeBase(list, { deleteMissing: true });

    expect(result).toStrictEqual({ ...NOTHING_DONE, created: 1, deleteSkipped: true, errors: 1 });
    expect(await findEntry('test_old')).not.toBeNull();
    expect(deleteVectorDocuments).not.toHaveBeenCalled();
  });

  it('should embed an entry again when its vector is lost, or with forceEmbedding', async () => {
    const list = [{ key: 'test_embed', text: 'Embedded text.' }];
    await populateKnowledgeBase(list);
    const entry = await findEntry('test_embed');
    loseVector('knowledges', entry?._id);

    // 'Embedded text.' embedded once each time: the fake embeddings cost a token a word
    expect((await populateKnowledgeBase(list)).totalTokens).toBe(2);
    expect((await populateKnowledgeBase(list, { forceEmbedding: true })).totalTokens).toBe(2);
  });
});
