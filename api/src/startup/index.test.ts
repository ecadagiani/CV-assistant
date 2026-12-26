/** The start with every service mocked. test/integration/helpers/database.ts runs it on a real MongoDB. */
import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';

import { SETTINGS } from '../../test/helpers/fakeSettings.ts';
import { populateKnowledgeBase } from '../controllers/llmController/knowledge.ts';
import { reindexEmbeddings } from '../controllers/llmController/reindex.ts';
import { getSettings } from '../controllers/settingController/index.ts';
import { connectToMongo } from '../infra/mongo.ts';
import { dropLegacyIndexes, ensureVectorIndexes } from '../infra/redis/vectorIndexes.ts';
import { readJson } from '../utils/files.ts';
import { logInfo } from '../utils/logger.ts';
import { initDatabase, startServices } from './index.ts';

vi.mock('../infra/i18n.ts', () => ({ initI18n: vi.fn() }));
vi.mock('../infra/mongo.ts', () => ({ connectToMongo: vi.fn() }));
vi.mock('../infra/redis/vectorIndexes.ts', () => ({
  dropLegacyIndexes: vi.fn(),
  ensureVectorIndexes: vi.fn(() => Promise.resolve({ created: false })),
}));
vi.mock('../controllers/llmController/knowledge.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  populateKnowledgeBase: vi.fn(),
}));
vi.mock('../controllers/llmController/reindex.ts', () => ({ reindexEmbeddings: vi.fn(() => Promise.resolve()) }));
vi.mock('../controllers/settingController/migrateLlmSettings.ts', () => ({ migrateLlmSettings: vi.fn() }));
vi.mock('../utils/files.ts', { spy: true });

beforeEach(() => {
  vi.spyOn(mongoose, 'syncIndexes').mockResolvedValue({});
});

describe('initDatabase', () => {
  // without any option: a text that the admin edited stays
  it('should add the knowledges of the resources when it runs', async () => {
    await initDatabase();

    expect(populateKnowledgeBase).toHaveBeenCalledExactlyOnceWith(
      expect.arrayContaining([
        { key: 'skills', text: 'Robin Example masters JavaScript and knows Python.' },
      ]) as unknown,
    );
  });

  it('should stop when a knowledge of the resources has no text', async () => {
    vi.mocked(readJson).mockReturnValue([{ key: 'skills', text: '' }]);

    await expect(initDatabase()).rejects.toThrow(ZodError);
  });
});

describe('startServices', () => {
  it('should create the vector indexes of the embedding model that the settings name', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_EMBEDDING_MODEL: 'openai:embedding-test',
      LLM_EMBEDDING_SIZE: 4,
    });

    await startServices();

    expect(ensureVectorIndexes).toHaveBeenCalledExactlyOnceWith({
      embeddingModel: 'openai:embedding-test',
      embeddingSize: 4,
    });
  });

  it('should drop the vector indexes of the first versions when it runs', async () => {
    await startServices();

    expect(dropLegacyIndexes).toHaveBeenCalledOnce();
  });

  it('should embed every text again when a vector index is new', async () => {
    vi.mocked(ensureVectorIndexes).mockResolvedValue({ created: true });

    await startServices();

    expect(reindexEmbeddings).toHaveBeenCalledOnce();
  });

  it('should embed nothing again when the vector indexes exist', async () => {
    await startServices();

    expect(reindexEmbeddings).not.toHaveBeenCalled();
  });

  it('should start when the texts cannot be embedded again', async () => {
    vi.mocked(ensureVectorIndexes).mockResolvedValue({ created: true });
    vi.mocked(reindexEmbeddings).mockRejectedValue(new Error('Embedding API down'));

    await expect(startServices()).resolves.toBeUndefined();
  });

  it('should not start when MongoDB cannot be reached', async () => {
    vi.mocked(connectToMongo).mockRejectedValue(new Error('Mongo down'));

    await expect(startServices()).rejects.toThrow('Mongo down');
  });

  it('should end the log with the step that fails when MongoDB cannot be reached', async () => {
    vi.mocked(connectToMongo).mockRejectedValue(new Error('Mongo down'));

    await Promise.allSettled([startServices()]);

    expect(logInfo).toHaveBeenLastCalledWith({ withStdOut: true }, 'Connecting to MongoDB...');
  });
});
