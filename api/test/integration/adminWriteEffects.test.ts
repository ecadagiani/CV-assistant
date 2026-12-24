/**
 * What a write of the admin does outside MongoDB: the embedding that it pays for, the vector that it keeps and the
 * reindexing that it starts. adminWrite.test.ts plays the writes themselves.
 */
import { describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { reindexEmbeddings } from '../../src/controllers/llmController/reindex.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { SettingModel } from '../../src/models/setting.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { storedKeys } from './helpers/fakeVectorStore.ts';

vi.mock(import('../../src/controllers/llmController/reindex.ts'));

useTestDatabase();
const admin = useAdminApi();

describe('a knowledge', () => {
  it('should not pay for an embedding when its key is empty', async () => {
    const response = await admin.call('/knowledges', { body: { key: '', text: 'A text' }, method: 'POST' });

    expect(response.status).toBe(400);
    expect(getEmbedding).not.toHaveBeenCalled();
  });

  it('should keep its vector when an update cannot be saved', async () => {
    const { body: knowledge } = await admin.json<{ _id: string }>('/knowledges', {
      body: { key: 'admin_kept', text: 'Old text' },
      method: 'POST',
    });
    vi.spyOn(KnowledgeModel.prototype, 'save').mockRejectedValueOnce(new Error('MongoDB down'));

    const response = await admin.call(`/knowledges/${knowledge._id}`, { body: { text: 'New text' }, method: 'PATCH' });

    expect(response.status).toBe(500);
    expect(storedKeys().filter((key) => key.endsWith(`:knowledges:${knowledge._id}`))).toHaveLength(1);
  });
});

describe('a setting', () => {
  it('should not start a reindexing when it has nothing to do with the embeddings', async () => {
    const setting = await SettingModel.findOne({ key: 'WAITING_MESSAGE_TIMEOUT' });

    const response = await admin.call(`/settings/${String(setting?._id)}`, { body: { value: 1234 }, method: 'PATCH' });

    expect(response.status).toBe(200);
    expect(reindexEmbeddings).not.toHaveBeenCalled();
  });
});
