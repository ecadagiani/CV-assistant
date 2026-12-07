/**
 * Startup of the services (src/startup/index.js) with every service mocked: the order of the steps,
 * and initDatabase with the models spied on. test/integration/*.test.ts run startServices on an
 * in-memory MongoDB, with Redis faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../../test/helpers/fakeSettings.ts';
import { populateKnowledgeBase } from '../controllers/llmController/knowledge/index.js';
import { reindexEmbeddings } from '../controllers/llmController/reindex/index.ts';
import { DEFAULT_SETTINGS } from '../controllers/settingController/defaults/index.js';
import { saveNewSetting } from '../controllers/settingController/index.js';
import { migrateLlmSettings } from '../controllers/settingController/migrateLlmSettings/index.ts';
import initI18n from '../infra/i18n/index.js';
import connectToMongo from '../infra/mongo/index.js';
import { initRedis } from '../infra/redis/index.js';
import BanModel from '../models/ban/index.js';
import ConversationModel from '../models/conversation/index.js';
import KnowledgeModel from '../models/knowledge/index.js';
import LlmLimiterModel from '../models/llmLimiter/index.js';
import MessageModel from '../models/message/index.js';
import SemanticCacheModel from '../models/semanticCache/index.js';
import SettingModel from '../models/setting/index.js';
import UserModel from '../models/user/index.js';
import { initDatabase, startServices } from './index.js';

vi.mock('../infra/i18n/index.js', () => ({ default: vi.fn() }));
vi.mock('../infra/mongo/index.js', () => ({ default: vi.fn() }));
vi.mock('../infra/redis/index.js', () => ({ initRedis: vi.fn(() => Promise.resolve({ created: false })) }));
vi.mock(import('../controllers/llmController/knowledge/index.js'), () => ({ populateKnowledgeBase: vi.fn() }));
vi.mock(import('../controllers/llmController/reindex/index.ts'), () => ({
  reindexEmbeddings: vi.fn(() => Promise.resolve({ knowledgeTokens: 0, semanticCacheTokens: 0 })),
}));
vi.mock(import('../controllers/settingController/migrateLlmSettings/index.ts'), () => ({
  migrateLlmSettings: vi.fn(() => Promise.resolve([])),
}));
vi.mock(import('../controllers/settingController/index.js'), async () => {
  const fake = await import('../../test/helpers/fakeSettings.ts');
  return { ...fake, saveNewSetting: vi.fn(fake.saveNewSetting) };
});

const MODELS = [
  UserModel,
  ConversationModel,
  MessageModel,
  LlmLimiterModel,
  SemanticCacheModel,
  BanModel,
  SettingModel,
  KnowledgeModel,
];

let syncIndexes: ReturnType<typeof vi.spyOn>[] = [];
beforeEach(() => {
  syncIndexes = MODELS.map((model) => vi.spyOn(model, 'syncIndexes').mockResolvedValue([] as never));
});

describe('initDatabase', () => {
  it('syncs the indexes of every model', async () => {
    await initDatabase();

    for (const spy of syncIndexes) expect(spy).toHaveBeenCalledOnce();
  });

  it('renames the legacy LLM settings before it saves the defaults', async () => {
    await initDatabase();

    expect(vi.mocked(migrateLlmSettings).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(saveNewSetting).mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('saves each default setting with its description', async () => {
    // saveNewSetting keeps a stored value: covered on MongoDB by test/integration/settings.test.ts
    await initDatabase();

    expect(saveNewSetting).toHaveBeenCalledTimes(DEFAULT_SETTINGS.length);
    const [first] = DEFAULT_SETTINGS;
    expect(saveNewSetting).toHaveBeenCalledWith(first?.key, first?.value, first?.description);
  });

  it('adds the knowledges of the resources that are not stored yet', async () => {
    await initDatabase();

    expect(populateKnowledgeBase).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ key: 'identity' })]),
      { forceEmbedding: false, updateIfTextChanged: false },
    );
  });
});

describe('startServices', () => {
  it('loads i18n, connects MongoDB, initializes its data, then creates the Redis indexes of the embedding model', async () => {
    await startServices({ mongoUri: 'mongodb://db.test:27017/cv' });

    const order = [initI18n, connectToMongo, populateKnowledgeBase, initRedis].map(
      (fn) => vi.mocked(fn).mock.invocationCallOrder[0],
    );
    expect(order).toStrictEqual([...order].sort((first = 0, second = 0) => first - second));
    expect(order).not.toContain(undefined);
    expect(connectToMongo).toHaveBeenCalledWith('mongodb://db.test:27017/cv');
    expect(initRedis).toHaveBeenCalledWith({
      embeddingModel: TEST_SETTINGS.LLM_EMBEDDING_MODEL,
      embeddingSize: TEST_SETTINGS.LLM_EMBEDDING_SIZE,
    });
    expect(reindexEmbeddings).not.toHaveBeenCalled();
  });

  it('fills the index of the embedding model in the background when it was just created', async () => {
    vi.mocked(initRedis).mockResolvedValueOnce({ created: true });

    await startServices();

    expect(reindexEmbeddings).toHaveBeenCalledOnce();
  });

  it.each([
    ['the connection', connectToMongo],
    ['the knowledge base', populateKnowledgeBase],
  ])('stops and rejects when %s fails, before the Redis indexes', async (_label, step) => {
    const error = new Error('step failed');
    vi.mocked(step).mockRejectedValueOnce(error);

    await expect(startServices()).rejects.toBe(error);
    expect(initRedis).not.toHaveBeenCalled();
  });

  it('lets connectToMongo build the URI from the DB_* variables by default', async () => {
    await startServices();

    expect(connectToMongo).toHaveBeenCalledWith(undefined);
  });
});
