/**
 * The fixed routes of the admin (src/routes/adminRoute/actions.ts): dashboard stats, the background
 * reindex and re-embedding, and the nearest semantic caches.
 */
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import type { AdminNearestResponse, AdminStats } from '../../src/contract/admin.ts';

import { reindexEmbeddings } from '../../src/controllers/llmController/reindex/index.ts';
import {
  createSemanticCache,
  reEmbedAllSemanticCache,
} from '../../src/controllers/llmController/semanticCache/index.ts';
import SemanticCache from '../../src/models/semanticCache/index.ts';
import User from '../../src/models/user/index.ts';
import { useAdminApi } from '../helpers/adminClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { fakeEmbedding } from '../helpers/fakeVectorStore.ts';

vi.mock(import('../../src/controllers/llmController/reindex/index.ts'), () => ({
  reindexEmbeddings: vi.fn(() => Promise.resolve({ knowledgeTokens: 0, semanticCacheTokens: 0 })),
}));
vi.mock(import('../../src/controllers/llmController/semanticCache/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  reEmbedAllSemanticCache: vi.fn(() => Promise.resolve(0)),
}));

useTestDatabase();
const admin = useAdminApi();

function cacheOf(question: string) {
  return createSemanticCache({
    language: 'en',
    model: 'openai:test-model',
    modelSize: 'LARGE',
    prompt: 'prompt',
    question,
    questionEmbedding: fakeEmbedding(question),
    response: `Answer to ${question}`,
  });
}

describe('GET /api/admin/stats', () => {
  it('answers the figures of the dashboard', async () => {
    await User.create({});

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.nbUsers).toBeGreaterThanOrEqual(1);
    expect(body.nbNewUserPerDayEvolution).toBeInstanceOf(Array);
  });
});

describe('background actions', () => {
  it('starts the reindex of the embeddings and answers 202 at once', async () => {
    const response = await admin.call('/knowledges/reindex', { method: 'POST' });

    expect(response.status).toBe(202);
    expect(reindexEmbeddings).toHaveBeenCalledOnce();
  });

  it('starts the re-embedding of the semantic caches and answers 202 at once', async () => {
    const response = await admin.call('/semantic-caches/re-embed', { method: 'POST' });

    expect(response.status).toBe(202);
    expect(reEmbedAllSemanticCache).toHaveBeenCalledOnce();
  });
});

describe('GET /api/admin/semantic-caches/:id/nearest', () => {
  it('answers the caches closest to the question, nearest first, the cache itself left out', async () => {
    const cache = await cacheOf('what are your skills');
    const close = await cacheOf('what are your main skills');
    const far = await cacheOf('zzz');

    const { body, status } = await admin.json<AdminNearestResponse>(`/semantic-caches/${cache._id.toString()}/nearest`);

    expect(status).toBe(200);
    const questions = body.nearest.map((item) => item.question);
    expect(questions).not.toContain('what are your skills');
    expect(questions.indexOf(close.question ?? '')).toBeLessThan(questions.indexOf(far.question ?? ''));
    expect(body.nearest.every((item) => typeof item.score === 'number')).toBe(true);
    expect(body.nearest.map((item) => item.score)).toStrictEqual(
      body.nearest.map((item) => item.score).toSorted((a, b) => a - b),
    );
    expect(body.totalTokens).toBeGreaterThan(0);
  });

  it('answers 404 to an absent cache, and 400 to one without question', async () => {
    const absent = new mongoose.Types.ObjectId().toString();
    const noQuestion = await SemanticCache.create({ responses: [] });

    expect((await admin.call(`/semantic-caches/${absent}/nearest`)).status).toBe(404);
    expect((await admin.call(`/semantic-caches/${noQuestion._id.toString()}/nearest`)).status).toBe(400);
  });
});
