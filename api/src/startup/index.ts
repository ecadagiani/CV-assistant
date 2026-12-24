import mongoose from 'mongoose';
import { z } from 'zod';

import { RESOURCES_DIR } from '../config.ts';
import { newKnowledgeSchema, populateKnowledgeBase } from '../controllers/llmController/knowledge.ts';
import { reindexEmbeddings } from '../controllers/llmController/reindex.ts';
import { DEFAULT_SETTINGS } from '../controllers/settingController/defaults.ts';
import { getSettings, saveNewSetting } from '../controllers/settingController/index.ts';
import { migrateLlmSettings } from '../controllers/settingController/migrateLlmSettings.ts';
import { initI18n } from '../infra/i18n.ts';
import { connectToMongo } from '../infra/mongo.ts';
import { dropLegacyIndexes, ensureVectorIndexes } from '../infra/redis/vectorIndexes.ts';
import { runInBackground } from '../utils/background.ts';
import { readJson } from '../utils/files.ts';
import { logInfo } from '../utils/logger.ts';

/** Starts what the API needs to answer a visitor. The first step that fails stops the start. */
export async function startServices({ mongoUri }: { mongoUri?: string } = {}): Promise<void> {
  await runStep('Loading the texts', initI18n);
  await runStep('Connecting to MongoDB', () => connectToMongo(mongoUri));
  await initDatabase();
  await runStep('Preparing the vector indexes of Redis', prepareVectorIndexes);
}

/** Gives the database what this version of the API expects. What the admin edited stays as it is. */
export async function initDatabase(): Promise<void> {
  await runStep('Syncing the indexes of MongoDB', () => mongoose.syncIndexes());
  await runStep('Adding the missing settings', addMissingSettings);
  await runStep('Adding the missing knowledges', addMissingKnowledges);
}

/** Logs the step before it runs: the last line of a start that hangs or fails says where. */
async function runStep(label: string, task: () => Promise<unknown>): Promise<void> {
  logInfo({ withStdOut: true }, `${label}...`);
  await task();
}

async function addMissingSettings(): Promise<void> {
  await migrateLlmSettings();
  await Promise.all(DEFAULT_SETTINGS.map(({ description, key, value }) => saveNewSetting(key, value, description)));
}

async function addMissingKnowledges(): Promise<void> {
  const knowledgeFile = readJson(`${RESOURCES_DIR}/LLM/knowledges.json`);
  await populateKnowledgeBase(z.array(newKnowledgeSchema).parse(knowledgeFile));
}

async function prepareVectorIndexes(): Promise<void> {
  await dropLegacyIndexes();
  const { LLM_EMBEDDING_MODEL, LLM_EMBEDDING_SIZE } = await getSettings('LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE');
  const { created } = await ensureVectorIndexes({
    embeddingModel: LLM_EMBEDDING_MODEL,
    embeddingSize: LLM_EMBEDDING_SIZE,
  });
  // the start does not wait for the embeddings, which take one request for each text
  if (created) runInBackground('New vector index, reindexing the embeddings', reindexEmbeddings);
}
