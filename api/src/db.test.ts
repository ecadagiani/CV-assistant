/**
 * Startup of MongoDB (src/db.js) with the connection and the models spied on: the connection
 * waits for 'open', then initMongo syncs the indexes, adds the missing settings and the
 * knowledge base. test/integration/*.test.ts run it for real on an in-memory MongoDB.
 */
import mongoose from 'mongoose';
import cachegoose from 'recachegoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../test/helpers/fakeSettings.ts';
import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from './config.js';
import { populateKnowledgeBase } from './controllers/llmController/knowledge.js';
import { saveNewSetting } from './controllers/settingController.js';
import connectToMongo, { initMongo } from './db.js';
import { DEFAULT_SETTINGS } from './defaultSettings.js';
import BanModel from './models/ban.js';
import ConversationModel from './models/conversation.js';
import KnowledgeModel from './models/knowledge.js';
import LlmLimiterModel from './models/llmLimiter.js';
import MessageModel from './models/message.js';
import SemanticCacheModel from './models/semanticCache.js';
import SettingModel from './models/setting.js';
import UserModel from './models/user.js';

vi.mock('recachegoose', () => ({ default: vi.fn() }));
vi.mock(import('./controllers/llmController/knowledge.js'), () => ({ populateKnowledgeBase: vi.fn() }));
vi.mock(import('./controllers/settingController.js'), async () => {
  const fake = await import('../test/helpers/fakeSettings.ts');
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

  it('adds each default setting with its description, keeping the values already stored', async () => {
    await initMongo();

    expect(saveNewSetting).toHaveBeenCalledTimes(DEFAULT_SETTINGS.length);
    const [first] = DEFAULT_SETTINGS;
    expect(saveNewSetting).toHaveBeenCalledWith(first?.key, first?.value, first?.description);
    expect(TEST_SETTINGS.LLM_PROMPT).toMatch(/^Date:/); // the test value was not replaced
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
