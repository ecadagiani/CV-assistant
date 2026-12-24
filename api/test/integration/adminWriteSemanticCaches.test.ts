/** The updates of a semantic cache in the admin: its question, embedded again before it is saved, and its answers. */
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeEmbedding, fakeRedisClient, storedKeys } from './helpers/fakeVectorStore.ts';

useTestDatabase();
const admin = useAdminApi();

describe('semantic caches in the admin', () => {
  it('embeds the question again when it changes', async () => {
    const cache = await SemanticCacheModel.create({ question: 'old question', responses: [] });

    await admin.call(`/semantic-caches/${cache._id.toString()}`, { body: { question: 'new' }, method: 'PATCH' });

    const stored = await fakeRedisClient.json.get(
      String(storedKeys().find((key) => key.endsWith(cache._id.toString()))),
    );
    expect(stored).toMatchObject({ semanticCacheQuestion: 'new', semanticCacheVector: fakeEmbedding('new') });
  });

  it('embeds again only when the question changes, and keeps the old question when that embedding fails', async () => {
    const cache = await SemanticCacheModel.create({ question: 'old question', responses: [] });
    const path = `/semantic-caches/${cache._id.toString()}`;

    await admin.call(path, { body: { question: 'old question' }, method: 'PATCH' });
    expect(getEmbedding).not.toHaveBeenCalled();

    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Embedding API down'));
    expect((await admin.call(path, { body: { question: 'new' }, method: 'PATCH' })).status).toBe(500);
    expect((await SemanticCacheModel.findById(cache._id).lean())?.question).toBe('old question');
  });

  it('takes back the whole responses of a cache, with their tool calls and their knowledges', async () => {
    const response = {
      language: 'en',
      response: 'Robin won one.',
      searchedKnowledges: [new mongoose.Types.ObjectId().toString()],
      toolCalls: [{ input: { categories: ['reward'] }, name: 'show_timeline' }],
    };
    const cache = await SemanticCacheModel.create({ question: 'a question', responses: [] });
    const path = `/semantic-caches/${cache._id.toString()}`;

    const { status } = await admin.call(path, { body: { responses: [response] }, method: 'PATCH' });

    expect(status).toBe(200);
    expect(JSON.parse(JSON.stringify(await SemanticCacheModel.findById(cache._id)))).toMatchObject({
      responses: [response],
    });
  });
});
