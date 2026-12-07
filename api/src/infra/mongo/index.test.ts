/**
 * Startup of MongoDB (src/infra/mongo/index.js) with the connection and the models spied on: the connection
 * waits for 'open', then initMongo syncs the indexes, adds the missing settings and the
 * knowledge base. test/integration/*.test.ts run it for real on an in-memory MongoDB.
 */
import mongoose from 'mongoose';
import cachegoose from 'recachegoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from '../../config/index.js';
import { populateKnowledgeBase } from '../../controllers/llmController/knowledge/index.js';
import { DEFAULT_SETTINGS } from '../../controllers/settingController/defaults/index.js';
import { saveNewSetting } from '../../controllers/settingController/index.js';
import BanModel from '../../models/ban/index.js';
import ConversationModel from '../../models/conversation/index.js';
import KnowledgeModel from '../../models/knowledge/index.js';
import LlmLimiterModel from '../../models/llmLimiter/index.js';
import MessageModel from '../../models/message/index.js';
import SemanticCacheModel from '../../models/semanticCache/index.js';
import SettingModel from '../../models/setting/index.js';
import UserModel from '../../models/user/index.js';
import connectToMongo, { initMongo } from './index.js';

vi.mock('recachegoose', () => ({ default: vi.fn() }));
vi.mock(import('../../controllers/llmController/knowledge/index.js'), () => ({ populateKnowledgeBase: vi.fn() }));
vi.mock(import('../../controllers/settingController/index.js'), async () => {
  const fake = await import('../../../test/helpers/fakeSettings.ts');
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

describe('initMongo', () => {
  it('syncs the indexes of every model', async () => {
    await initMongo();

    for (const spy of syncIndexes) expect(spy).toHaveBeenCalledOnce();
  });

  it('saves each default setting with its description', async () => {
    // saveNewSetting keeps a stored value: covered on MongoDB by test/integration/settings.test.ts
    await initMongo();

    expect(saveNewSetting).toHaveBeenCalledTimes(DEFAULT_SETTINGS.length);
    const [first] = DEFAULT_SETTINGS;
    expect(saveNewSetting).toHaveBeenCalledWith(first?.key, first?.value, first?.description);
  });

  it('adds the knowledges of the resources that are not stored yet', async () => {
    await initMongo();

    expect(populateKnowledgeBase).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ key: 'identity' })]),
      { forceEmbedding: false, updateIfTextChanged: false },
    );
  });
});

describe('connectToMongo', () => {
  function spyConnection() {
    const handlers: Record<string, (value?: unknown) => Promise<void> | void> = {};
    const connect = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    vi.spyOn(mongoose.connection, 'on').mockImplementation((event, handler) => {
      handlers[String(event)] = handler as (value?: unknown) => void;
      return mongoose.connection;
    });
    vi.spyOn(mongoose.connection, 'once').mockImplementation((event, handler) => {
      handlers[String(event)] = handler as () => Promise<void>;
      return mongoose.connection;
    });
    return { connect, handlers };
  }

  it('connects to the URI, sets up the memory query cache and resolves once initialized', async () => {
    const { connect, handlers } = spyConnection();

    const connected = connectToMongo('mongodb://db.test:27017/cv');
    await handlers['open']?.();
    await connected;

    expect(cachegoose).toHaveBeenCalledWith(mongoose, { engine: 'memory' });
    expect(connect).toHaveBeenCalledWith('mongodb://db.test:27017/cv');
    expect(syncIndexes[0]).toHaveBeenCalledOnce();
  });

  it('builds the URI from the DB_* variables by default', () => {
    const { connect } = spyConnection();

    void connectToMongo();

    expect(connect).toHaveBeenCalledWith(
      `mongodb://${String(DB_USERNAME)}:${String(DB_PASSWORD)}@${String(DB_HOST)}:${String(DB_PORT)}/${String(DB_NAME)}`,
    );
  });

  it('rejects on a connection error', async () => {
    const { handlers } = spyConnection();
    const error = new Error('auth failed');

    const connected = connectToMongo('mongodb://db.test:27017/cv');
    await handlers['error']?.(error);

    await expect(connected).rejects.toBe(error);
  });
});
