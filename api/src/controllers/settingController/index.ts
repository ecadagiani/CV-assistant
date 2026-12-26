import type { SettingKey, SettingValue } from './defaults.ts';

import { SettingModel } from '../../models/setting.ts';
import { cacheRead } from '../../utils/cache.ts';
import { logError } from '../../utils/logger.ts';
import { getDefaultValue } from './defaults.ts';
import { settingValueSchema } from './valueSchema.ts';

/** Every setting of the database by its key: the defaults, and any key added since. */
type Settings = Record<string, unknown>;

const settingsCache = cacheRead(readAllSettings, 3_600_000);

/** Makes the next read fetch the settings from the database. To call after each write. */
export const clearSettingsCache = settingsCache.clear;
export const getAllSettings = settingsCache.get;

async function readAllSettings(): Promise<Settings> {
  const settings = await SettingModel.find();
  return Object.fromEntries(settings.map(({ key, value }) => [key, parseOrDefault(key, value)]));
}

/** Gives the default rather than throw: one bad value in the database must not silence the chat. */
function parseOrDefault(key: string, value: unknown): unknown {
  const { data, success } = settingValueSchema(key).safeParse(value);
  if (success) return data;
  logError({}, `Setting '${key}' has a value of the wrong type: its default is used instead`);
  return getDefaultValue(key);
}

/** Inserts a setting, unless its key exists: a value edited in the admin stays. Tells whether it was inserted. */
export async function saveNewSetting(key: string, value: unknown, description = ''): Promise<boolean> {
  if (await SettingModel.exists({ key })) return false;

  await SettingModel.create({ description, key, value });
  clearSettingsCache();
  return true;
}

/** @throws When the setting is not in the database. */
export async function getSetting<Key extends SettingKey>(key: Key): Promise<SettingValue<Key>> {
  return readSetting(await getAllSettings(), key);
}

/** @throws When one of the settings is not in the database. */
export async function getSettings<Key extends SettingKey>(...keys: Key[]): Promise<{ [K in Key]: SettingValue<K> }> {
  const settings = await getAllSettings();
  // the loop fills every key
  const values = {} as { [K in Key]: SettingValue<K> };
  for (const key of keys) values[key] = readSetting(settings, key);
  return values;
}

function readSetting<Key extends SettingKey>(settings: Settings, key: Key): SettingValue<Key> {
  const value = settings[key];
  if (value === undefined) throw new Error(`Setting '${key}' not found`);
  // parseOrDefault gave it the type of its default
  return value as SettingValue<Key>;
}
