import type { AdminSettingInput } from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';
import { z } from 'zod';

import type { AdminCollection, AdminDocument } from './types.ts';

import { SettingModel } from '../../../models/setting.ts';
import { runInBackground } from '../../../utils/background.ts';
import { reindexEmbeddings } from '../../llmController/reindex.ts';
import { clearSettingsCache } from '../../settingController/index.ts';
import { settingValueSchema } from '../../settingController/valueSchema.ts';
import { valueWithoutOperator } from '../requestSchemas/index.ts';

// each embedding model has its own index in Redis, which starts empty
const EMBEDDING_SETTING_KEYS = ['LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE'];

const settingBodySchema = matches<AdminSettingInput>()(
  z.strictObject({ description: z.string().optional(), key: z.string(), value: valueWithoutOperator }),
);

export const settings: AdminCollection = {
  afterWrite: applySetting,
  beforeSave: refuseMistypedValue,
  createBodySchema: settingBodySchema,
  defaultSort: { by: 'key', direction: 'asc' },
  filters: { description: 'text', key: 'text' },
  listFields: ['key', 'value', 'description'],
  model: SettingModel,
  name: 'settings',
  updateBodySchema: settingBodySchema,
};

function refuseMistypedValue(doc: AdminDocument): void {
  // an object schema, for the error to name the field of the form
  z.object({ value: settingValueSchema(String(doc.get('key'))) }).parse(doc.toObject());
}

/** Makes the API use the setting at once. Reindexing costs money: a setting saved unchanged does not. */
function applySetting(doc: AdminDocument, modifiedPaths: readonly string[]): void {
  clearSettingsCache();
  const isChanged = modifiedPaths.includes('key') || modifiedPaths.includes('value');
  if (isChanged && EMBEDDING_SETTING_KEYS.includes(String(doc.get('key')))) {
    runInBackground('Embedding setting changed, reindexing the embeddings', reindexEmbeddings);
  }
}
