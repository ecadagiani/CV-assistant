import type { SettingKey, SettingValue } from './defaults.ts';

import { SettingModel } from '../../models/setting.ts';

/** Every setting of the database by its key: the defaults, and any key added since. */
type Settings = Record<string, unknown>;

const CACHE_DURATION_MS = 3_600_000;

let cache: { expiresAt: number; settings: Settings } | undefined;

/** Inserts a setting, unless its key exists: a value edited in the admin stays. Tells whether it was inserted. */
export async function saveNewSetting(key: string, value: unknown, description = ''): Promise<boolean> {
  if (await SettingModel.exists({ key })) return false;

  await SettingModel.create({ description, key, value });
  clearSettingsCache();
  return true;
}

/** Makes the next read fetch the settings from the database. To call after each write. */
export function clearSettingsCache(): void {
  cache = undefined;
}

export async function getAllSettings(): Promise<Settings> {
  if (!cache || Date.now() > cache.expiresAt) {
    const settings = await SettingModel.find();
    cache = {
      expiresAt: Date.now() + CACHE_DURATION_MS,
      settings: Object.fromEntries(settings.map(({ key, value }) => [key, value])),
    };
  }
  return cache.settings;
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
  // nothing checks a value edited in the admin: it is trusted to have kept the type of its default
  return value as SettingValue<Key>;
}
