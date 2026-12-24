/**
 * The text that populateKnowledgeBase (src/controllers/llmController/knowledge.ts) embeds: the one MongoDB holds,
 * not the one of the list it receives. In MongoDB and in the fake vector store of test/integration/helpers/fakeVectorStore.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { vectorStoreKeys } from '../../src/infra/redis/vectorIndexes.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeRedisClient } from './helpers/fakeVectorStore.ts';

useTestDatabase();

// the Redis keys of the default LLM_EMBEDDING_MODEL setting
const { knowledges: KNOWLEDGES } = vectorStoreKeys('openai:text-embedding-3-large', 3072);
const FILE = [{ key: 'test_text', text: 'Text of the file.' }];

let redisKey: string;

// MongoDB and Redis hold a text edited in the admin, which the file does not have
beforeEach(async () => {
  await KnowledgeModel.deleteMany({ key: 'test_text' });
  await populateKnowledgeBase([{ key: 'test_text', text: 'Edited text.' }]);
  redisKey = `${KNOWLEDGES.keyPrefix}:${String((await KnowledgeModel.findOne({ key: 'test_text' }))?._id)}`;
  vi.mocked(getEmbedding).mockClear();
});

async function vectorText(): Promise<unknown> {
  return (await fakeRedisClient.json.get(redisKey))?.['knowledgeText'];
}

describe('populateKnowledgeBase embeds the text of MongoDB', () => {
  it('for a knowledge missing from Redis', async () => {
    await fakeRedisClient.del(redisKey);

    expect(await populateKnowledgeBase(FILE)).toMatchObject({ errors: 0, updated: 0 });

    expect(await vectorText()).toBe('Edited text.');
    expect(getEmbedding).toHaveBeenCalledExactlyOnceWith('Edited text.', 'openai:text-embedding-3-large');
  });

  it('with forceEmbedding', async () => {
    await populateKnowledgeBase(FILE, { forceEmbedding: true });

    expect(await vectorText()).toBe('Edited text.');
    expect(getEmbedding).toHaveBeenCalledOnce();
  });

  it('with updateIfTextChanged, which first gives the document the text of the file', async () => {
    await fakeRedisClient.del(redisKey);

    expect(await populateKnowledgeBase(FILE, { updateIfTextChanged: true })).toMatchObject({ updated: 1 });

    expect((await KnowledgeModel.findOne({ key: 'test_text' }))?.text).toBe('Text of the file.');
    expect(await vectorText()).toBe('Text of the file.');
  });

  it('when Redis holds an older text than MongoDB, and nothing when both hold the same', async () => {
    const vector = await fakeRedisClient.json.get(redisKey);
    await fakeRedisClient.json.set(redisKey, '$', { ...vector, knowledgeText: 'Older text.' });

    await populateKnowledgeBase(FILE);
    expect(await vectorText()).toBe('Edited text.');

    await populateKnowledgeBase(FILE);
    expect(getEmbedding).toHaveBeenCalledOnce();
  });

  it('after an update whose embedding failed, when the same sync runs again', async () => {
    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Provider down'));

    expect(await populateKnowledgeBase(FILE, { updateIfTextChanged: true })).toMatchObject({ errors: 1, updated: 1 });
    expect(await vectorText()).toBe('Edited text.');

    expect(await populateKnowledgeBase(FILE, { updateIfTextChanged: true })).toMatchObject({ errors: 0, updated: 0 });
    expect(await vectorText()).toBe('Text of the file.');
  });

  it('counts an error for a document without text, and leaves its vector as it is', async () => {
    await KnowledgeModel.updateOne({ key: 'test_text' }, { $unset: { text: 1 } });

    expect(await populateKnowledgeBase(FILE)).toMatchObject({ errors: 1 });
    expect(await vectorText()).toBe('Edited text.');
  });
});
