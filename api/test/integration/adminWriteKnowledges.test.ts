/** What the admin writes in the knowledge base: each text is embedded in Redis before the entry is saved in MongoDB. */
import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';

import { describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { storedKeys, storedVector } from './helpers/fakeVectorStore.ts';

useTestDatabase();
const admin = useAdminApi();

type Saved = { _id: string };

function makeNextSaveFail(): void {
  vi.spyOn(KnowledgeModel.prototype, 'save').mockRejectedValueOnce(new Error('MongoDB down'));
}

describe('a new entry', () => {
  it('should get its vector in Redis', async () => {
    const entry = { key: 'admin_new', text: 'A new knowledge' };

    const { body, status } = await admin.json<Saved>('/knowledges', { body: entry, method: 'POST' });

    expect(status).toBe(201);
    expect(getEmbedding).toHaveBeenCalledWith('A new knowledge', expect.any(String));
    expect(storedVector('knowledges', body._id)).toMatchObject({ knowledgeText: 'A new knowledge' });
  });

  it('should not cost an embedding when its key is empty', async () => {
    const { status } = await admin.call('/knowledges', { body: { key: '', text: 'A text' }, method: 'POST' });

    expect(status).toBe(400);
    expect(getEmbedding).not.toHaveBeenCalled();
  });

  it('should not cost an embedding when its key is taken', async () => {
    await KnowledgeModel.create({ key: 'admin_taken', text: 'First' });
    const entry = { key: 'admin_taken', text: 'Second' };

    const { body, status } = await admin.json<AdminWriteError>('/knowledges', { body: entry, method: 'POST' });

    expect(status).toBe(400);
    expect(body.fields).toStrictEqual({ key: 'Already used' });
    expect(getEmbedding).not.toHaveBeenCalled();
  });

  it('should not be saved when its embedding fails', async () => {
    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Embedding API down'));
    const entry = { key: 'admin_failed', text: 'Lost' };

    const { status } = await admin.call('/knowledges', { body: entry, method: 'POST' });

    expect(status).toBe(500);
    expect(await KnowledgeModel.exists({ key: 'admin_failed' })).toBeNull();
  });

  it('should leave no vector behind when it cannot be saved', async () => {
    const keysBefore = storedKeys();
    makeNextSaveFail();
    const entry = { key: 'admin_unsaved', text: 'Lost' };

    const { status } = await admin.call('/knowledges', { body: entry, method: 'POST' });

    expect(status).toBe(500);
    expect(getEmbedding).toHaveBeenCalledOnce();
    expect(storedKeys()).toStrictEqual(keysBefore);
  });
});

describe('an edited entry', () => {
  it('should be embedded only when its text changes, and keep the old one when that fails', async () => {
    const entry = await KnowledgeModel.create({ key: 'admin_edit', text: 'Old text' });
    const path = `/knowledges/${String(entry._id)}`;

    await admin.call(path, { body: { text: 'Old text' }, method: 'PATCH' });
    expect(getEmbedding).not.toHaveBeenCalled();

    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Embedding API down'));
    const { status } = await admin.call(path, { body: { text: 'New text' }, method: 'PATCH' });
    expect(status).toBe(500);
    expect((await KnowledgeModel.findById(entry._id).lean())?.text).toBe('Old text');
  });

  it('should stay in the search when its new text cannot be saved', async () => {
    const entry = { key: 'admin_kept', text: 'Old text' };
    const { body: saved } = await admin.json<Saved>('/knowledges', { body: entry, method: 'POST' });
    makeNextSaveFail();

    const { status } = await admin.call(`/knowledges/${saved._id}`, { body: { text: 'New text' }, method: 'PATCH' });

    expect(status).toBe(500);
    // the text was embedded before the save: the LLM reads the new one until the entry is saved again
    expect(storedVector('knowledges', saved._id)).toMatchObject({ knowledgeText: 'New text' });
  });
});
