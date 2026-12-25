/** What the admin writes in the settings. The API keeps them in memory for an hour, but follows an edit at once. */
import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { reindexEmbeddings } from '../../src/controllers/llmController/reindex.ts';
import { clearSettingsCache, getAllSettings, getSetting } from '../../src/controllers/settingController/index.ts';
import { SettingModel } from '../../src/models/setting.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

vi.mock(import('../../src/controllers/llmController/reindex.ts'), () => ({
  reindexEmbeddings: vi.fn(() => Promise.resolve({ knowledgeTokens: 0, semanticCacheTokens: 0 })),
}));

useTestDatabase();
const admin = useAdminApi();

async function pathOf(key: string): Promise<string> {
  return `/settings/${String((await SettingModel.findOne({ key }))?._id)}`;
}

describe('a setting', () => {
  afterEach(async () => {
    await SettingModel.updateOne({ key: 'LLM_EMBEDDING_SIZE' }, { value: 3072 });
    await SettingModel.updateOne({ key: 'WAITING_MESSAGE_TIMEOUT' }, { value: 3000 });
    clearSettingsCache();
  });

  it('should take effect at once when its value changes', async () => {
    const path = await pathOf('WAITING_MESSAGE_TIMEOUT');
    await getAllSettings(); // the old value is now in memory

    const { body, status } = await admin.json<{ value: unknown }>(path, { body: { value: 1234 }, method: 'PATCH' });

    expect(status).toBe(200);
    expect(body.value).toBe(1234);
    expect(await getSetting('WAITING_MESSAGE_TIMEOUT')).toBe(1234);
  });

  it('should start a reindex when it is one of the embeddings, and only if its value changes', async () => {
    const path = await pathOf('LLM_EMBEDDING_SIZE');

    await admin.call(path, { body: { description: 'Same value', value: 3072 }, method: 'PATCH' });
    expect(reindexEmbeddings).not.toHaveBeenCalled();

    await admin.call(path, { body: { value: 1536 }, method: 'PATCH' });
    expect(reindexEmbeddings).toHaveBeenCalledOnce();
  });

  it('should start no reindex when it is not one of the embeddings', async () => {
    const path = await pathOf('WAITING_MESSAGE_TIMEOUT');

    const { status } = await admin.call(path, { body: { value: 1234 }, method: 'PATCH' });

    expect(status).toBe(200);
    expect(reindexEmbeddings).not.toHaveBeenCalled();
  });

  it('should hold any JSON value', async () => {
    const value = { nested: [1, 'two', { three: true }] };

    const { status } = await admin.call('/settings', { body: { key: 'ADMIN_TEST_SETTING', value }, method: 'POST' });

    expect(status).toBe(201);
    expect((await getAllSettings())['ADMIN_TEST_SETTING']).toStrictEqual(value);
  });

  it('should be refused when its value holds a key that starts with $, at any depth', async () => {
    const value = { list: [{ $where: 'sleep(1000)' }] };

    const { body, status } = await admin.json<AdminWriteError>(await pathOf('WAITING_MESSAGE_TIMEOUT'), {
      body: { value },
      method: 'PATCH',
    });

    expect(status).toBe(400);
    expect(body.fields).toStrictEqual({ value: 'An object key cannot start with $, at any depth' });
    expect(await getSetting('WAITING_MESSAGE_TIMEOUT')).toBe(3000);
  });

  it('should be refused, with the name of the field, when it has no value', async () => {
    const setting = { key: 'ADMIN_NO_VALUE' };

    const { body, status } = await admin.json<AdminWriteError>('/settings', { body: setting, method: 'POST' });

    expect(status).toBe(400);
    expect(Object.keys(body.fields ?? {})).toStrictEqual(['value']);
  });
});
