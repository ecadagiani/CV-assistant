/** The routes of the admin that are not those of a collection. The statistics of its dashboard are in adminStats*.test.ts. */
import type { AdminMeta, AdminNearestResponse } from '@cv-assistant/contract/admin.ts';

import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { reindexEmbeddings } from '../../src/controllers/llmController/reindex.ts';
import { reEmbedAllSemanticCache } from '../../src/controllers/llmController/semanticCache.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { createCache, scriptNearestCaches } from './helpers/semanticCache.ts';

vi.mock('../../src/controllers/llmController/reindex.ts', () => ({
  reindexEmbeddings: vi.fn(() => Promise.resolve({ knowledgeTokens: 0, semanticCacheTokens: 0 })),
}));
vi.mock('../../src/controllers/llmController/semanticCache.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  reEmbedAllSemanticCache: vi.fn(() => Promise.resolve(0)),
}));

useTestDatabase();
const admin = useAdminApi();

describe('GET /api/admin/meta', () => {
  it('should give the filters and the default sort of each collection, and the URL of the chat', async () => {
    const { body } = await admin.json<AdminMeta>('/meta');

    expect(Object.keys(body.filters).sort()).toStrictEqual([
      'bans',
      'conversations',
      'knowledges',
      'llm-limiters',
      'messages',
      'semantic-caches',
      'settings',
      'users',
    ]);
    expect(body.filters.messages).toMatchObject({ createdAt: 'date', isError: 'boolean', isFreeText: 'boolean' });
    expect(body.filters.messages['llm']).toStrictEqual({ enum: ['cached', 'generated', 'quota', 'timeout'] });
    expect(body.filters.bans['type']).toStrictEqual({ enum: ['COUNTRY', 'IP', 'IP_REGEX'] });
    expect(body.defaultSorts.conversations).toStrictEqual({ by: 'updatedAt', direction: 'desc' });
    expect(body.defaultSorts.settings).toStrictEqual({ by: 'key', direction: 'asc' });
    expect(body.frontUrl).toBe('http://localhost:3000'); // FRONT_URL, in vitest.config.ts
  });
});

describe('an action that embeds every text again', () => {
  it('should start, and answer at once, when it is for the whole of Redis', async () => {
    const { status } = await admin.call('/knowledges/reindex', { method: 'POST' });

    expect(status).toBe(202);
    expect(reindexEmbeddings).toHaveBeenCalledOnce();
  });

  it('should start, and answer at once, when it is for the semantic caches alone', async () => {
    const { status } = await admin.call('/semantic-caches/re-embed', { method: 'POST' });

    expect(status).toBe(202);
    expect(reEmbedAllSemanticCache).toHaveBeenCalledOnce();
  });
});

describe('GET /api/admin/semantic-caches/:id/nearest', () => {
  it('should give the caches that Redis finds, in the same order, without the cache itself', async () => {
    const far = await createCache('Where do you live?');
    const near = await createCache('What are your main skills?');
    const cache = await createCache('What are your skills?');
    scriptNearestCaches({ cache, distance: 0 }, { cache: near, distance: 0.1 }, { cache: far, distance: 0.4 });

    const { body, status } = await admin.json<AdminNearestResponse>(`/semantic-caches/${String(cache._id)}/nearest`);

    expect(status).toBe(200);
    expect(body).toStrictEqual({
      nearest: [
        { _id: String(near._id), distance: 0.1, question: 'What are your main skills?' },
        { _id: String(far._id), distance: 0.4, question: 'Where do you live?' },
      ],
      totalTokens: 4, // the fake embeddings cost a token a word
    });
  });

  it('should answer 404 when no cache has this id, and 400 when the cache has no question', async () => {
    const withoutQuestion = await SemanticCacheModel.create({ responses: [] });

    const { status: unknownId } = await admin.call(`/semantic-caches/${String(new Types.ObjectId())}/nearest`);
    const { status: noQuestion } = await admin.call(`/semantic-caches/${String(withoutQuestion._id)}/nearest`);

    expect(unknownId).toBe(404);
    expect(noQuestion).toBe(400);
  });
});
