import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';

/**
 * The creations and updates of the admin (src/routes/adminRoute/resourceRouter/write.ts): body schemas,
 * validation errors, the settings cache, and the embeddings written before a knowledge or a semantic
 * cache is saved.
 */
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding/index.ts';
import { reindexEmbeddings } from '../../src/controllers/llmController/reindex/index.ts';
import { clearSettingsCache, getAllSettings, getSetting } from '../../src/controllers/settingController/index.ts';
import Ban from '../../src/models/ban/index.ts';
import Knowledge from '../../src/models/knowledge/index.ts';
import LlmLimiter from '../../src/models/llmLimiter/index.ts';
import SemanticCache from '../../src/models/semanticCache/index.ts';
import Setting from '../../src/models/setting/index.ts';
import { useAdminApi } from '../helpers/adminClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { fakeEmbedding, fakeRedisClient, storedKeys } from '../helpers/fakeVectorStore.ts';

vi.mock(import('../../src/controllers/llmController/reindex/index.ts'), () => ({
  reindexEmbeddings: vi.fn(() => Promise.resolve({ knowledgeTokens: 0, semanticCacheTokens: 0 })),
}));

useTestDatabase();
const admin = useAdminApi();

type Saved = { _id: string } & Record<string, unknown>;

async function settingId(key: string): Promise<string> {
  return String((await Setting.findOne({ key }, { _id: 1 }).lean())?._id);
}

/** Sets a setting back to its value, wherever the test left it. */
async function restore(key: string, value: unknown): Promise<void> {
  await Setting.updateOne({ key }, { value });
  clearSettingsCache();
}

describe('settings', () => {
  it('serves an updated value at once, through the settings cache', async () => {
    await getAllSettings(); // fills the one-hour cache
    try {
      const { body, status } = await admin.json<Saved>(`/settings/${await settingId('WAITING_MESSAGE_TIMEOUT')}`, {
        body: { value: 1234 },
        method: 'PATCH',
      });

      expect(status).toBe(200);
      expect(body['value']).toBe(1234);
      expect(await getSetting('WAITING_MESSAGE_TIMEOUT')).toBe(1234);
    } finally {
      await restore('WAITING_MESSAGE_TIMEOUT', 3000);
    }
  });

  it('refuses a value holding a key that starts with $, at any depth', async () => {
    const id = await settingId('WAITING_MESSAGE_TIMEOUT');

    const { body, status } = await admin.json<AdminWriteError>(`/settings/${id}`, {
      body: { value: { list: [{ $where: 'sleep(1000)' }] } },
      method: 'PATCH',
    });

    expect(status).toBe(400);
    expect(body.fields).toStrictEqual({ value: 'An object key cannot start with $, at any depth' });
    expect(await getSetting('WAITING_MESSAGE_TIMEOUT')).toBe(3000);
  });

  it('reindexes the embeddings only when the value of an embedding setting changes', async () => {
    const path = `/settings/${await settingId('LLM_EMBEDDING_SIZE')}`;
    try {
      await admin.call(path, { body: { description: 'Same value', value: 3072 }, method: 'PATCH' });
      expect(reindexEmbeddings).not.toHaveBeenCalled();

      await admin.call(path, { body: { value: 1536 }, method: 'PATCH' });
      expect(reindexEmbeddings).toHaveBeenCalledOnce();
    } finally {
      await restore('LLM_EMBEDDING_SIZE', 3072);
    }
  });

  it('creates a setting holding any JSON value', async () => {
    const value = { nested: [1, 'two', { three: true }] };

    const { status } = await admin.json('/settings', { body: { key: 'ADMIN_TEST_SETTING', value }, method: 'POST' });

    expect(status).toBe(201);
    expect((await getAllSettings())['ADMIN_TEST_SETTING']).toStrictEqual(value);
  });

  it('answers 400 with the field Mongoose refused', async () => {
    const { body, status } = await admin.json<AdminWriteError>('/settings', {
      body: { key: 'ADMIN_NO_VALUE' },
      method: 'POST',
    });

    expect(status).toBe(400);
    expect(Object.keys(body.fields ?? {})).toStrictEqual(['value']);
  });
});

describe('knowledges', () => {
  it('embeds a new knowledge in Redis', async () => {
    const { body, status } = await admin.json<Saved>('/knowledges', {
      body: { key: 'admin_new', text: 'A new knowledge' },
      method: 'POST',
    });

    expect(status).toBe(201);
    expect(getEmbedding).toHaveBeenCalledWith('A new knowledge', expect.any(String));
    expect(storedKeys().filter((key) => key.endsWith(`:knowledges:${body._id}`))).toHaveLength(1);
  });

  it('writes nothing when the embedding fails', async () => {
    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Embedding API down'));

    const response = await admin.call('/knowledges', { body: { key: 'admin_failed', text: 'Lost' }, method: 'POST' });

    expect(response.status).toBe(500);
    expect(await Knowledge.exists({ key: 'admin_failed' })).toBeNull();
  });

  it('embeds again only when the text changes, and keeps the old text when that embedding fails', async () => {
    const knowledge = await Knowledge.create({ key: 'admin_edit', text: 'Old text' });
    const path = `/knowledges/${knowledge._id.toString()}`;

    await admin.call(path, { body: { text: 'Old text' }, method: 'PATCH' });
    expect(getEmbedding).not.toHaveBeenCalled();

    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Embedding API down'));
    expect((await admin.call(path, { body: { text: 'New text' }, method: 'PATCH' })).status).toBe(500);
    expect((await Knowledge.findById(knowledge._id).lean())?.text).toBe('Old text');
  });

  it('removes the vector of a new knowledge when its save fails after the embedding', async () => {
    const keysBefore = storedKeys();
    vi.spyOn(Knowledge.prototype, 'save').mockRejectedValueOnce(new Error('MongoDB down'));

    const response = await admin.call('/knowledges', { body: { key: 'admin_unsaved', text: 'Lost' }, method: 'POST' });

    expect(response.status).toBe(500);
    expect(getEmbedding).toHaveBeenCalledOnce();
    expect(storedKeys()).toStrictEqual(keysBefore);
  });

  it('refuses a duplicate key before paying for its embedding', async () => {
    await Knowledge.create({ key: 'admin_taken', text: 'First' });

    const { body, status } = await admin.json<AdminWriteError>('/knowledges', {
      body: { key: 'admin_taken', text: 'Second' },
      method: 'POST',
    });

    expect(status).toBe(400);
    expect(body.fields).toStrictEqual({ key: 'Already used' });
    expect(getEmbedding).not.toHaveBeenCalled();
  });
});

describe('bans and limiters', () => {
  it('answers 400 to a duplicate of a unique index', async () => {
    const ban = { reason: 'spam', type: 'IP', value: '198.51.100.7' };
    await admin.call('/bans', { body: ban, method: 'POST' });

    const { body, status } = await admin.json<AdminWriteError>('/bans', { body: ban, method: 'POST' });

    expect(status).toBe(400);
    expect(body).toStrictEqual({ error: 'Duplicate key', fields: { type: 'Already used', value: 'Already used' } });
  });

  it.each([
    ['a field outside the schema', { extra: 1, reason: 'r', type: 'IP', value: 'v' }, 'extra'],
    ['a value outside the enumeration', { reason: 'r', type: 'MAC', value: 'v' }, 'type'],
    ['a missing field', { type: 'IP', value: 'v' }, 'reason'],
  ])('answers 400 to %s, naming the field', async (_case, ban, field) => {
    const { body, status } = await admin.json<AdminWriteError>('/bans', { body: ban, method: 'POST' });

    expect(status).toBe(400);
    expect(Object.keys(body.fields ?? {})).toStrictEqual([field]);
  });

  it('refuses an IP_REGEX value that is not a regular expression, on creation and update', async () => {
    const invalid = { error: 'Validation failed', fields: { value: 'Invalid regular expression' } };
    const ban = { reason: 'r', type: 'IP_REGEX', value: '(' };
    expect((await admin.json('/bans', { body: ban, method: 'POST' })).body).toStrictEqual(invalid);

    const created = await admin.json<Saved>('/bans', { body: { ...ban, value: '^10\\.' }, method: 'POST' });
    const update = await admin.json(`/bans/${created.body._id}`, { body: { value: '[' }, method: 'PATCH' });
    expect(update).toStrictEqual({ body: invalid, status: 400 });

    const ip = await admin.json<Saved>('/bans', { body: { ...ban, type: 'IP' }, method: 'POST' });
    const retyped = await admin.json(`/bans/${ip.body._id}`, { body: { type: 'IP_REGEX' }, method: 'PATCH' });
    expect(retyped).toStrictEqual({ body: invalid, status: 400 });
    expect(await Ban.findById(ip.body._id).lean()).toMatchObject({ type: 'IP', value: '(' });
  });

  it('updates the counts of a limiter, and refuses any other field', async () => {
    const limiter = await LlmLimiter.create({
      ipAddress: '::1',
      largeModelLimit: 5,
      slimModelLimit: 20,
      user: new mongoose.Types.ObjectId(),
    });
    const path = `/llm-limiters/${limiter._id.toString()}`;

    expect((await admin.call(path, { body: { user: null }, method: 'PATCH' })).status).toBe(400);
    expect((await admin.call(path, { body: { largeModelCount: 4 }, method: 'PATCH' })).status).toBe(200);
    expect((await LlmLimiter.findById(limiter._id).lean())?.largeModelCount).toBe(4);
  });
});

describe('semantic caches', () => {
  it('embeds the question again when it changes', async () => {
    const cache = await SemanticCache.create({ question: 'old question', responses: [] });

    await admin.call(`/semantic-caches/${cache._id.toString()}`, { body: { question: 'new' }, method: 'PATCH' });

    const stored = await fakeRedisClient.json.get(
      String(storedKeys().find((key) => key.endsWith(cache._id.toString()))),
    );
    expect(stored).toMatchObject({ semanticCacheQuestion: 'new', semanticCacheVector: fakeEmbedding('new') });
  });

  it('embeds again only when the question changes, and keeps the old question when that embedding fails', async () => {
    const cache = await SemanticCache.create({ question: 'old question', responses: [] });
    const path = `/semantic-caches/${cache._id.toString()}`;

    await admin.call(path, { body: { question: 'old question' }, method: 'PATCH' });
    expect(getEmbedding).not.toHaveBeenCalled();

    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Embedding API down'));
    expect((await admin.call(path, { body: { question: 'new' }, method: 'PATCH' })).status).toBe(500);
    expect((await SemanticCache.findById(cache._id).lean())?.question).toBe('old question');
  });
});

describe('undeclared operations', () => {
  const id = new mongoose.Types.ObjectId().toString();

  it.each([
    ['POST', '/users'],
    ['POST', '/semantic-caches'],
    ['PATCH', `/messages/${id}`],
    ['PATCH', `/conversations/${id}`],
  ] as const)('answers 404 to %s %s', async (method, path) => {
    expect((await admin.call(path, { body: {}, method })).status).toBe(404);
  });

  it('answers 400 to an invalid id', async () => {
    expect((await admin.call('/bans/123', { body: {}, method: 'PATCH' })).status).toBe(400);
  });
});
