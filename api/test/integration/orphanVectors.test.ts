/**
 * The vectors whose MongoDB document is gone (src/controllers/llmController/orphanVectors/index.ts), deleted by the
 * reindex and by a sync with deleteMissing, in MongoDB and in the fake vector store of test/helpers/fakeVectorStore.ts.
 */
import { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge/index.ts';
import { deleteOrphanVectors } from '../../src/controllers/llmController/orphanVectors/index.ts';
import { reindexEmbeddings } from '../../src/controllers/llmController/reindex/index.ts';
import { getNearestSemanticCache } from '../../src/controllers/llmController/semanticCache/index.ts';
import { deleteVectorDocuments, vectorStoreKeys } from '../../src/infra/redis/index.ts';
import Knowledge from '../../src/models/knowledge/index.ts';
import SemanticCache from '../../src/models/semanticCache/index.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { fakeEmbedding, fakeRedisClient, storedKeys } from '../helpers/fakeVectorStore.ts';
import { withSetting } from '../helpers/liveSettings.ts';
import { newCache } from '../helpers/semanticCache.ts';

useTestDatabase();

const MODEL = 'openai:text-embedding-3-large';
const HOUR_SECONDS = 3600;

let addedKeys: string[] = [];
afterEach(async () => {
  await Promise.all(addedKeys.map((key) => fakeRedisClient.del(key)));
  addedKeys = [];
  await Knowledge.deleteMany({ key: /^test_/ });
});

/** An id created that many hours ago. */
function idFrom(hoursAgo: number): Types.ObjectId {
  const seconds = Math.floor(Date.now() / 1000) - hoursAgo * HOUR_SECONDS;
  // the counter of a new id, so that two ids of the same second differ
  return new Types.ObjectId(seconds.toString(16) + new Types.ObjectId().toString().slice(8));
}

/** Writes a vector for the id, with the default embedding model unless another is given, and returns its key. */
async function addVector(collection: 'knowledges' | 'semanticCache', id: Types.ObjectId, model = MODEL) {
  const key = `${vectorStoreKeys(model, 3072)[collection].keyPrefix}:${String(id)}`;
  const vector = fakeEmbedding('gone');
  await fakeRedisClient.json.set(
    key,
    '$',
    collection === 'knowledges'
      ? { knowledgeId: String(id), knowledgeText: 'Gone.', knowledgeVector: vector }
      : { semanticCacheId: String(id), semanticCacheQuestion: 'Gone?', semanticCacheVector: vector },
  );
  addedKeys.push(key);
  return key;
}

describe('deleteOrphanVectors', () => {
  it('deletes the vectors of an id gone from MongoDB, for every embedding model, and keeps the others', async () => {
    const orphan = idFrom(2);
    const orphanKeys = [
      await addVector('knowledges', orphan),
      await addVector('knowledges', orphan, 'openrouter:vendor/model:free'),
    ];
    const kept = await Knowledge.create({ _id: idFrom(2), key: 'test_kept', text: 'Kept.' });
    const keptKey = await addVector('knowledges', kept._id);
    const otherCollectionKey = await addVector('semanticCache', idFrom(2));
    const before = storedKeys();

    expect(await deleteOrphanVectors('knowledges')).toBe(1);

    expect(before).toStrictEqual(expect.arrayContaining([...orphanKeys, keptKey, otherCollectionKey]));
    expect(storedKeys()).toStrictEqual(before.filter((key) => !orphanKeys.includes(key)));
  });

  it('keeps a knowledge saved in MongoDB, then embedded, while it runs', async () => {
    const orphanKey = await addVector('knowledges', idFrom(2));
    let newKey = '';
    // right after the read of MongoDB: a list of the Redis ids made later would hold it
    const readIds = Knowledge.distinct.bind(Knowledge);
    vi.spyOn(Knowledge, 'distinct').mockImplementationOnce((async (...query: Parameters<typeof readIds>) => {
      const ids = await readIds(...query);
      const created = await Knowledge.create({ _id: idFrom(2), key: 'test_new', text: 'New.' });
      newKey = await addVector('knowledges', created._id);
      return ids;
    }) as unknown as typeof readIds);

    expect(await deleteOrphanVectors('knowledges')).toBe(1);

    expect(storedKeys()).not.toContain(orphanKey);
    expect(storedKeys()).toContain(newKey);
  });

  it('keeps the vector that the admin writes before it saves the new knowledge in MongoDB', async () => {
    const key = await addVector('knowledges', new Types.ObjectId());

    expect(await deleteOrphanVectors('knowledges')).toBe(0);

    expect(storedKeys()).toContain(key);
  });

  it('deletes nothing when MongoDB cannot be read', async () => {
    const key = await addVector('semanticCache', idFrom(2));
    vi.spyOn(SemanticCache, 'distinct').mockRejectedValueOnce(new Error('Mongo down'));

    await expect(deleteOrphanVectors('semanticCache')).rejects.toThrow('Mongo down');

    expect(storedKeys()).toContain(key);
    expect(deleteVectorDocuments).not.toHaveBeenCalled();
  });
});

describe('the callers of deleteOrphanVectors', () => {
  it('a reindex deletes the orphans of both collections, and succeeds again with none left', async () => {
    await newCache('Is Robin fictional?');
    const knowledgeKey = await addVector('knowledges', idFrom(2));
    const cacheKey = await addVector('semanticCache', idFrom(2));
    await expect(getNearestSemanticCache('Gone?')).rejects.toThrow('Unknown semantic cache');

    // the fake embeddings have 26 dimensions
    await withSetting('LLM_EMBEDDING_SIZE', 26, reindexEmbeddings);

    expect(storedKeys()).not.toContain(knowledgeKey);
    expect(storedKeys()).not.toContain(cacheKey);
    expect((await getNearestSemanticCache('Gone?')).nearest).toHaveLength(1);
    const keys = storedKeys();
    await withSetting('LLM_EMBEDDING_SIZE', 26, reindexEmbeddings);
    expect(storedKeys()).toStrictEqual(keys);
  });

  it('a sync deletes the orphan knowledges and counts them, only with deleteMissing', async () => {
    const key = await addVector('knowledges', idFrom(2));
    const cacheKey = await addVector('semanticCache', idFrom(2));
    const fixtures = (await Knowledge.find()).map((knowledge) => ({ key: knowledge.key, text: knowledge.text ?? '' }));

    expect((await populateKnowledgeBase(fixtures)).deletedOrphanVectors).toBe(0);
    expect(storedKeys()).toContain(key);

    expect(await populateKnowledgeBase(fixtures, { deleteMissing: true })).toMatchObject({
      deleted: 0,
      deletedOrphanVectors: 1,
    });
    expect(storedKeys()).not.toContain(key);
    expect(storedKeys()).toContain(cacheKey);
  });
});
