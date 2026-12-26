import { SettingModel } from '../../models/setting.ts';
import { logInfo } from '../../utils/logger.ts';
import { DEFAULT_SETTINGS } from './defaults.ts';
import { clearSettingsCache } from './index.ts';

/** The settings from the time when OpenAI was the only provider. The prefix turns a model into a `provider:model`. */
const LEGACY_SETTINGS = [
  { from: 'OPENAI_SLIM_MODEL', prefix: 'openai:', to: 'LLM_SLIM_MODEL' },
  { from: 'OPENAI_LARGE_MODEL', prefix: 'openai:', to: 'LLM_LARGE_MODEL' },
  { from: 'OPENAI_EMBEDDING_MODEL', prefix: 'openai:', to: 'LLM_EMBEDDING_MODEL' },
  { from: 'OPENAI_EMBEDDING_SIZE', prefix: '', to: 'LLM_EMBEDDING_SIZE' },
];

/** Renames the OPENAI_* settings of a former database. To run before the defaults take the new names. */
export async function migrateLlmSettings(): Promise<void> {
  for (const { from, prefix, to } of LEGACY_SETTINGS) {
    const legacySetting = await SettingModel.findOne({ key: from });
    if (!legacySetting || (await SettingModel.exists({ key: to }))) continue;

    const value: unknown = legacySetting.value;
    await SettingModel.updateOne(
      { _id: legacySetting._id },
      {
        description: DEFAULT_SETTINGS.find(({ key }) => key === to)?.description ?? '',
        key: to,
        value: typeof value === 'string' ? `${prefix}${value}` : value,
      },
    );
    clearSettingsCache();
    logInfo({ withStdOut: true }, `Setting ${from} renamed to ${to}`);
  }
}
