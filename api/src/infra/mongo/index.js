import BPromise from 'bluebird';
import mongoose from 'mongoose';
import cachegoose from 'recachegoose';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME, RESOURCES_DIR } from '../../config/index.js';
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
import { readJson } from '../../utils/files/index.js';
import { logError, logInfo } from '../../utils/logger/index.js';

/**
 * Syncs the indexes, inserts the missing settings and the new knowledges.
 * Called on the first connection; exported for the integration tests.
 */
export async function initMongo() {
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

  await BPromise.map(DEFAULT_SETTINGS, ({ description, key, value }) => saveNewSetting(key, value, description));
  logInfo({ withStdOut: true }, 'Settings initialized');

  logInfo({ withStdOut: true }, 'Initializing knowledges...');
  const knowledges = readJson(`/${RESOURCES_DIR}/LLM/knowledges.json`);
  await populateKnowledgeBase(knowledges, { forceEmbedding: false, updateIfTextChanged: false });
  logInfo({ withStdOut: true }, 'Knowledges initialized');
}

/**
 * Connects mongoose to the database, then runs initMongo.
 *
 * @param {string} [uri] - MongoDB connection string, built from the DB_* environment variables by default.
 * @returns {Promise<void>}
 */
async function connectToMongo(uri = `mongodb://${DB_USERNAME}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}`) {
  cachegoose(mongoose, {
    engine: 'memory',
  });
  return new Promise((resolve, reject) => {
    logInfo({ withStdOut: true }, 'Connecting to database...');
    mongoose.connect(uri);
    mongoose.connection.on('error', (err) => {
      logError({ withStdOut: true }, 'Error on mongoose.connection', err);
      reject(err);
    });
    mongoose.connection.once('open', async () => {
      logInfo({ withStdOut: true }, 'Connected to database');
      await initMongo();
      resolve();
    });
  });
}

export default connectToMongo;
