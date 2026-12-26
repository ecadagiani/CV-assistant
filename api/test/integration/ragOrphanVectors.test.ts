/** The vectors that stay in Redis once their document is gone from MongoDB, and what deletes them. */
import { Types } from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { VectorCollection } from '../../src/infra/redis/vectorIndexes.ts';

import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { deleteOrphanVectors } from '../../src/controllers/llmController/orphanVectors.ts';
import { reindexEmbeddings } from '../../src/controllers/llmController/reindex.ts';
import { getNearestSemanticCaches } from '../../src/controllers/llmController/semanticCache.ts';
import { deleteVectorDocuments, saveVectorDocument } from '../../src/infra/redis/vectorDocuments.ts';
import { vectorStoreKeys } from '../../src/infra/redis/vectorIndexes.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeEmbedding, fakeRedisClient, storedKeys } from './helpers/fakeVectorStore.ts';
import { deleteTestEntries } from './helpers/knowledgeBase.ts';
import { createCache } from './helpers/semanticCache.ts';
import { changeSetting } from './helpers/settings.ts';

useTestDatabase();

const MODEL = 'openai:embedding-test';
const SIZE = 26; // of the fake embeddings: a reindex refuses any other
const HOUR_SECONDS = 3600;

const addedKeys: string[] = [];

beforeEach(async () => {
  await changeSetting('LLM_EMBEDDING_MODEL', MODEL);
  await changeSetting('LLM_EMBEDDING_SIZE', SIZE);
});

afterEach(async () => {
  for (const key of addedKeys.splice(0)) await fakeRedisClient.del(key);
  await deleteTestEntries();
  await SemanticCacheModel.deleteMany({});
});

/** An id made that many hours ago, unlike any other. */
function idFrom(hoursAgo: number): Types.ObjectId {
  const seconds = Math.floor(Date.now() / 1000) - hoursAgo * HOUR_SECONDS;
  // the first 8 digits of an id are its time
  return new Types.ObjectId(seconds.toString(16) + new Types.ObjectId().toString().slice(8));
}

/** Stores a vector for a document that MongoDB may not have, and returns its key in Redis. */
async function addVector(collection: VectorCollection, id: Types.ObjectId): Promise<string> {
  const store = vectorStoreKeys(MODEL, SIZE)[collection];
  const vector = fakeEmbedding('gone');
  await saveVectorDocument(
    store,
    String(id),
    collection === 'knowledges'
      ? { knowledgeId: String(id), knowledgeText: 'Gone.', knowledgeVector: vector }
      : { semanticCacheId: String(id), semanticCacheQuestion: 'Gone?', semanticCacheVector: vector },
  );
  const key = `${store.keyPrefix}:${String(id)}`;
  addedKeys.push(key);
  return key;
}

describe('deleteOrphanVectors', () => {
  it('should delete the vector of an id gone from MongoDB, and no others', async () => {
    const orphanKey = await addVector('knowledges', idFrom(3));
    const entry = await KnowledgeModel.create({ _id: idFrom(3), key: 'test_kept', text: 'Kept.' });
    const entryKey = await addVector('knowledges', entry._id);
    const otherCollectionKey = await addVector('semanticCache', idFrom(3));

    expect(await deleteOrphanVectors('knowledges')).toBe(1);

    expect(storedKeys()).not.toContain(orphanKey);
    expect(storedKeys()).toContain(entryKey);
    expect(storedKeys()).toContain(otherCollectionKey);
  });

  it('should keep the vector of an old cache when MongoDB still holds it', async () => {
    const orphanKey = await addVector('semanticCache', idFrom(3));
    const cache = await SemanticCacheModel.create({ _id: idFrom(3), question: 'Kept?' });
    const cacheKey = await addVector('semanticCache', cache._id);

    expect(await deleteOrphanVectors('semanticCache')).toBe(1);

    expect(storedKeys()).not.toContain(orphanKey);
    expect(storedKeys()).toContain(cacheKey);
  });

  it('should keep the vector of a new entry when MongoDB does not hold it yet', async () => {
    // the admin embeds the text first, which can take an hour of retries
    const key = await addVector('knowledges', idFrom(1));

    expect(await deleteOrphanVectors('knowledges')).toBe(0);

    expect(storedKeys()).toContain(key);
  });

  it('should delete nothing when MongoDB cannot be read', async () => {
    const key = await addVector('semanticCache', idFrom(3));
    vi.spyOn(SemanticCacheModel, 'distinct').mockRejectedValueOnce(new Error('Mongo down'));

    await expect(deleteOrphanVectors('semanticCache')).rejects.toThrow('Mongo down');

    expect(storedKeys()).toContain(key);
    expect(deleteVectorDocuments).not.toHaveBeenCalled();
  });
});

describe('an orphan vector', () => {
  it('should be deleted by a reindex, which then finds nothing more to delete', async () => {
    await createCache('Is Robin fictional?');
    const entryKey = await addVector('knowledges', idFrom(3));
    const cacheKey = await addVector('semanticCache', idFrom(3));
    await expect(getNearestSemanticCaches('Gone?')).rejects.toThrow('Unknown semantic cache');

    await reindexEmbeddings();

    expect(storedKeys()).not.toContain(entryKey);
    expect(storedKeys()).not.toContain(cacheKey);
    expect((await getNearestSemanticCaches('Gone?')).nearest).toHaveLength(1);

    const keys = storedKeys();
    await reindexEmbeddings();
    expect(storedKeys()).toStrictEqual(keys);
  });

  it('should be deleted, and counted, by a sync of the knowledge base only with deleteMissing', async () => {
    const entryKey = await addVector('knowledges', idFrom(3));
    const cacheKey = await addVector('semanticCache', idFrom(3));
    const entries = await KnowledgeModel.find();
    const list = entries.map(({ key, text }) => ({ key, text: text ?? '' }));

    expect((await populateKnowledgeBase(list)).deletedOrphanVectors).toBe(0);
    expect(storedKeys()).toContain(entryKey);

    const result = await populateKnowledgeBase(list, { deleteMissing: true });

    expect(result).toMatchObject({ deleted: 0, deletedOrphanVectors: 1 });
    expect(storedKeys()).not.toContain(entryKey);
    expect(storedKeys()).toContain(cacheKey);
  });
});
