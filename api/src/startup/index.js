import BPromise from 'bluebird';

import { RESOURCES_DIR } from '../config/index.js';
import { populateKnowledgeBase } from '../controllers/llmController/knowledge/index.js';
import { reindexEmbeddings } from '../controllers/llmController/reindex/index.ts';
import { DEFAULT_SETTINGS } from '../controllers/settingController/defaults/index.js';
import { clearSettingsCache, getSettings, saveNewSetting } from '../controllers/settingController/index.js';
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
import { readJson } from '../utils/files/index.js';
import { logError, logInfo } from '../utils/logger/index.js';

/**
 * Syncs the indexes, inserts the missing settings and the new knowledges.
 * Runs once MongoDB is connected; exported for the tests.
 *
 * @returns {Promise<void>}
 */
export async function initDatabase() {
  logInfo({ withStdOut: true }, 'Syncing indexes...');
  await UserModel.syncIndexes();
  await ConversationModel.syncIndexes();
  await MessageModel.syncIndexes();
  await LlmLimiterModel.syncIndexes();
  await SemanticCacheModel.syncIndexes();
  await BanModel.syncIndexes();
  await SettingModel.syncIndexes();
  await KnowledgeModel.syncIndexes();

  // Initialize settings
  logInfo({ withStdOut: true }, 'Initializing settings...');
  const renamedSettings = await migrateLlmSettings();
  if (renamedSettings.length > 0) {
    clearSettingsCache();
    logInfo({ withStdOut: true }, `Settings renamed to their LLM_* key: ${renamedSettings.join(', ')}`);
  }
  await BPromise.map(DEFAULT_SETTINGS, ({ description, key, value }) => saveNewSetting(key, value, description));
  logInfo({ withStdOut: true }, 'Settings initialized');

  logInfo({ withStdOut: true }, 'Initializing knowledges...');
  const knowledges = readJson(`/${RESOURCES_DIR}/LLM/knowledges.json`);
  await populateKnowledgeBase(knowledges, { forceEmbedding: false, updateIfTextChanged: false });
  logInfo({ withStdOut: true }, 'Knowledges initialized');
}

/**
 * Starts the services the API needs, in order: i18n, MongoDB and its data, then the Redis indexes.
 * The only module of src allowed to import every layer (see the import-x/no-restricted-paths zones of eslint.config.js).
 *
 * @param {Object} [options]
 * @param {string} [options.mongoUri] - Forwarded to connectToMongo; its default applies when omitted.
 * @returns {Promise<void>}
 */
export async function startServices({ mongoUri } = {}) {
  await initI18n();
  await connectToMongo(mongoUri);
  await initDatabase();
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = await getSettings('LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE');
  const redis = await initRedis({ embeddingModel: LLM_EMBEDDING_MODEL, embeddingSize: LLM_EMBEDDING_SIZE });
  if (redis?.created) {
    // a new embedding model, or the first start after the per-model indexes: fill its index in the background
    reindexEmbeddings()
      .then((tokens) => logInfo({ withStdOut: true }, 'Embeddings reindexed', tokens))
      .catch((error) => logError({ withStdOut: true }, 'Embeddings reindex error:', error));
  }
}
