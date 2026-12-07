/** One-off migration of the OpenAI-only LLM settings to the provider:model settings of the multi-provider layer. */
import SettingModel from '../../../models/setting/index.ts';
import { DEFAULT_SETTINGS } from '../defaults/index.js';

interface LegacySetting {
  from: string;
  /** Prepended to a string value, so that the model of an existing database keeps being used. */
  prefix: string;
  to: string;
}

const LEGACY_SETTINGS: readonly LegacySetting[] = [
  { from: 'OPENAI_SLIM_MODEL', prefix: 'openai:', to: 'LLM_SLIM_MODEL' },
  { from: 'OPENAI_LARGE_MODEL', prefix: 'openai:', to: 'LLM_LARGE_MODEL' },
  { from: 'OPENAI_EMBEDDING_MODEL', prefix: 'openai:', to: 'LLM_EMBEDDING_MODEL' },
  { from: 'OPENAI_EMBEDDING_SIZE', prefix: '', to: 'LLM_EMBEDDING_SIZE' },
];

/**
 * Renames each OPENAI_* setting of the database to its LLM_* key, with the value prefixed by its provider and the
 * description of the new default. Skips a key whose LLM_* setting already exists. Runs before the defaults are
 * inserted (initDatabase), so that they do not replace the values edited in AdminJS.
 *
 * @returns The keys renamed.
 */
export async function migrateLlmSettings(): Promise<string[]> {
  const renamed: string[] = [];
  for (const { from, prefix, to } of LEGACY_SETTINGS) {
    const [legacy, existing] = await Promise.all([
      SettingModel.findOne({ key: from }),
      SettingModel.exists({ key: to }),
    ]);
    if (legacy && !existing) {
      const value: unknown = legacy.get('value');
      await SettingModel.updateOne(
        { _id: legacy._id },
        {
          description: DEFAULT_SETTINGS.find(({ key }) => key === to)?.description ?? '',
          key: to,
          value: typeof value === 'string' ? `${prefix}${value}` : value,
        },
      );
      renamed.push(from);
    }
  }
  return renamed;
}
