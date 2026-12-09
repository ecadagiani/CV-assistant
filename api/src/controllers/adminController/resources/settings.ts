import type { AdminSettingInput } from '@cv-assistant/contract/admin.ts';

import { z } from 'zod';

import type { AdminDocument, AdminResource } from './types.ts';

import SettingModel from '../../../models/setting/index.ts';
import { reindexEmbeddings } from '../../llmController/reindex/index.ts';
import { clearSettingsCache } from '../../settingController/index.ts';
import { runInBackground } from '../background/index.ts';
import { matches, mixedValue } from '../requestSchemas/index.ts';

// the embedding settings name the Redis index of the vectors: a change fills the index of the new model
const EMBEDDING_SETTING_KEYS = new Set(['LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE']);

const settingBody = matches<AdminSettingInput>()(
  z.strictObject({ description: z.string().optional(), key: z.string(), value: mixedValue }),
);

/**
 * Empties the settings cache, so that the change applies at once, and reindexes the embeddings when the
 * value of an embedding setting changed: saving it unchanged does not pay for a reindex.
 */
function afterSettingWrite(
  doc: AdminDocument,
  { modified, removed }: { modified: readonly string[]; removed: boolean },
) {
  clearSettingsCache();
  const changed = modified.includes('value') || modified.includes('key');
  if (!removed && changed && EMBEDDING_SETTING_KEYS.has(String(doc.get('key')))) {
    runInBackground('Embedding setting changed, reindexing the embeddings', reindexEmbeddings);
  }
}

/** Read by the API through a one-hour cache, which every write here empties. */
export const settings: AdminResource = {
  afterWrite: afterSettingWrite,
  createBody: settingBody,
  defaultSort: { by: 'key', direction: 'asc' },
  filters: { description: 'text', key: 'text' },
  listFields: ['key', 'value', 'description'],
  model: SettingModel,
  name: 'settings',
  remove: true,
  updateBody: settingBody,
};
