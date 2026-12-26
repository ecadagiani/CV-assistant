/** What the admin edits in a semantic cache: its question, which is embedded again before it is saved, and its answers. */
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeEmbedding, storedVector } from './helpers/fakeVectorStore.ts';

useTestDatabase();
const admin = useAdminApi();

describe('an edited semantic cache', () => {
  it('should get a new vector when its question changes', async () => {
    const cache = await SemanticCacheModel.create({ question: 'old question', responses: [] });

    await admin.call(`/semantic-caches/${String(cache._id)}`, { body: { question: 'new' }, method: 'PATCH' });

    expect(storedVector('semanticCache', cache._id)).toMatchObject({
      semanticCacheQuestion: 'new',
      semanticCacheVector: fakeEmbedding('new'),
    });
  });

  it('should be embedded only when its question changes, and keep the old one when that fails', async () => {
    const cache = await SemanticCacheModel.create({ question: 'old question', responses: [] });
    const path = `/semantic-caches/${String(cache._id)}`;

    await admin.call(path, { body: { question: 'old question' }, method: 'PATCH' });
    expect(getEmbedding).not.toHaveBeenCalled();

    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Embedding API down'));
    const { status } = await admin.call(path, { body: { question: 'new' }, method: 'PATCH' });
    expect(status).toBe(500);
    expect((await SemanticCacheModel.findById(cache._id).lean())?.question).toBe('old question');
  });

  it('should take back its whole answers, with their tool calls and their knowledge entries', async () => {
    const cache = await SemanticCacheModel.create({ question: 'a question', responses: [] });
    const response = {
      language: 'en',
      response: 'Robin won one.',
      searchedKnowledges: [String(new Types.ObjectId())],
      toolCalls: [{ input: { categories: ['reward'] }, name: 'show_timeline' }],
    };

    const { status } = await admin.call(`/semantic-caches/${String(cache._id)}`, {
      body: { responses: [response] },
      method: 'PATCH',
    });

    expect(status).toBe(200);
    const saved: unknown = JSON.parse(JSON.stringify(await SemanticCacheModel.findById(cache._id)));
    expect(saved).toMatchObject({ responses: [response] });
  });
});
