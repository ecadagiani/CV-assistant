/** The routes of the admin that are not those of a collection. The statistics of its dashboard are in adminStats*.test.ts. */
import type { AdminMeta, AdminNearestResponse } from '@cv-assistant/contract/admin.ts';

import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { reindexEmbeddings } from '../../src/controllers/llmController/reindex.ts';
import { reEmbedAllSemanticCache } from '../../src/controllers/llmController/semanticCache.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { createCache } from './helpers/semanticCache.ts';

vi.mock(import('../../src/controllers/llmController/reindex.ts'), () => ({
  reindexEmbeddings: vi.fn(() => Promise.resolve({ knowledgeTokens: 0, semanticCacheTokens: 0 })),
}));
vi.mock(import('../../src/controllers/llmController/semanticCache.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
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
    expect(body.frontUrl).toBe('http://localhost:3000');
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
  it('should give the caches with the closest questions, closest first, without the cache itself', async () => {
    const cache = await createCache('what are your skills');
    await createCache('what are your main skills');
    await createCache('zzz');

    const { body, status } = await admin.json<AdminNearestResponse>(`/semantic-caches/${String(cache._id)}/nearest`);

    expect(status).toBe(200);
    expect(body.nearest.map(({ question }) => question)).toStrictEqual(['what are your main skills', 'zzz']);
    const scores = body.nearest.map(({ score }) => score);
    expect(scores.every((score) => typeof score === 'number')).toBe(true);
    expect(scores).toStrictEqual(scores.toSorted((a, b) => a - b));
    expect(body.totalTokens).toBeGreaterThan(0);
  });

  it('should answer 404 when no cache has this id, and 400 when the cache has no question', async () => {
    const withoutQuestion = await SemanticCacheModel.create({ responses: [] });

    const { status: unknownId } = await admin.call(`/semantic-caches/${String(new Types.ObjectId())}/nearest`);
    const { status: noQuestion } = await admin.call(`/semantic-caches/${String(withoutQuestion._id)}/nearest`);

    expect(unknownId).toBe(404);
    expect(noQuestion).toBe(400);
  });
});
