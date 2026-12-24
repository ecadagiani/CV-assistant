import { RESOURCES_DIR } from '../config.ts';
import { populateKnowledgeBase } from '../controllers/llmController/knowledge.ts';
import { reindexEmbeddings } from '../controllers/llmController/reindex.ts';
import { DEFAULT_SETTINGS } from '../controllers/settingController/defaults.ts';
import { clearSettingsCache, getSettings, saveNewSetting } from '../controllers/settingController/index.ts';
import { migrateLlmSettings } from '../controllers/settingController/migrateLlmSettings.ts';
import { initI18n } from '../infra/i18n.ts';
import { connectToMongo } from '../infra/mongo.ts';
import { initRedis } from '../infra/redis.ts';
import { BanModel } from '../models/ban.ts';
import { ConversationModel } from '../models/conversation.ts';
import { KnowledgeModel } from '../models/knowledge.ts';
import { LlmLimiterModel } from '../models/llmLimiter.ts';
import { MessageModel } from '../models/message/index.ts';
import { SemanticCacheModel } from '../models/semanticCache.ts';
import { SettingModel } from '../models/setting.ts';
import { UserModel } from '../models/user.ts';
import { readJson } from '../utils/files.ts';
import { logError, logInfo } from '../utils/logger.ts';
import { mapAsync } from '../utils/promise.ts';

/**
 * Syncs the indexes, inserts the missing settings and the new knowledges.
 * Runs once MongoDB is connected; exported for the tests.
 */
export async function initDatabase(): Promise<void> {
  void logInfo({ withStdOut: true }, 'Syncing indexes...');
  await UserModel.syncIndexes();
  await ConversationModel.syncIndexes();
  await MessageModel.syncIndexes();
  await LlmLimiterModel.syncIndexes();
  await SemanticCacheModel.syncIndexes();
  await BanModel.syncIndexes();
  await SettingModel.syncIndexes();
  await KnowledgeModel.syncIndexes();

  // Initialize settings
  void logInfo({ withStdOut: true }, 'Initializing settings...');
  const renamedSettings = await migrateLlmSettings();
  if (renamedSettings.length > 0) {
    clearSettingsCache();
    void logInfo({ withStdOut: true }, `Settings renamed to their LLM_* key: ${renamedSettings.join(', ')}`);
  }
  await mapAsync(DEFAULT_SETTINGS, ({ description, key, value }) => saveNewSetting(key, value, description));
  void logInfo({ withStdOut: true }, 'Settings initialized');

  void logInfo({ withStdOut: true }, 'Initializing knowledges...');
  // the knowledge base of the resources
  const knowledges = readJson(`/${RESOURCES_DIR}/LLM/knowledges.json`) as { key: string; text: string }[];
  await populateKnowledgeBase(knowledges, { forceEmbedding: false, updateIfTextChanged: false });
  void logInfo({ withStdOut: true }, 'Knowledges initialized');
}

/**
 * Starts the services the API needs, in order: i18n, MongoDB and its data, then the Redis indexes.
 * This folder alone may import every layer of src (the import-x/no-restricted-paths zones of .eslint/api.js).
 *
 * @param options.mongoUri - Forwarded to connectToMongo; its default applies when omitted.
 */
export async function startServices({ mongoUri }: { mongoUri?: string | undefined } = {}): Promise<void> {
  await initI18n();
  await connectToMongo(mongoUri);
  await initDatabase();
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = await getSettings('LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE');
  const redis = await initRedis({ embeddingModel: LLM_EMBEDDING_MODEL, embeddingSize: LLM_EMBEDDING_SIZE });
  if (redis.created) {
    // a new embedding model, or the first start after the per-model indexes: fill its index in the background
    reindexEmbeddings()
      .then((tokens) => logInfo({ withStdOut: true }, 'Embeddings reindexed', tokens))
      .catch((error: unknown) => logError({ withStdOut: true }, 'Embeddings reindex error:', error));
  }
}
