import type { SettingKey, SettingValue } from './defaults/index.ts';

import SettingModel from '../../models/setting/index.ts';
import { logError } from '../../utils/logger/index.ts';

/** Every setting of the database by its key: the defaults, and any key added since. */
type Settings = Record<string, unknown>;

let cachedSettings: null | Settings = null;
let lastFetchTime = 0;
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour

/**
 * Saves a new setting to the database and updates the cache.
 *
 * @param key - The key of the setting to be saved.
 * @param value - The value of the setting to be saved. Can be of any type.
 * @param description - The optional description of the setting to be saved.
 * @returns true if a new setting was saved, false if the setting already existed in the database.
 * @throws {Error} If there's an error saving to the database or updating the cache.
 */
export async function saveNewSetting(key: string, value: unknown, description = ''): Promise<boolean> {
  // Check if the setting already exists in the database
  const existingSetting = await SettingModel.findOne({ key });
  if (existingSetting) {
    return false; // Indicate that the setting already existed
  }

  // Save the new setting in the database
  const newSetting = new SettingModel({
    description,
    key,
    value,
  });
  await newSetting.save();

  // Update the cache
  cachedSettings ??= {};
  cachedSettings[key] = value;

  return true; // Indicate that a new setting was saved
}

/**
 * Empties the settings cache: the next read fetches every setting from the database. Called after a write in the admin.
 */
export function clearSettingsCache(): void {
  cachedSettings = null;
}

export async function getAllSettings(): Promise<Settings> {
  const now = Date.now();
  if (!cachedSettings || now - lastFetchTime > CACHE_DURATION) {
    const settings = await SettingModel.find();
    cachedSettings = settings.reduce<Settings>((acc, setting) => {
      acc[setting.key] = setting.value;
      return acc;
    }, {});
    lastFetchTime = now;
  }
  return cachedSettings;
}

/**
 * Reads a setting in the settings already fetched.
 * @throws {Error} If the setting is not found.
 */
function readSetting<Key extends SettingKey>(settings: Settings, key: Key): SettingValue<Key> {
  const value = settings[key];
  if (value === undefined) {
    void logError({}, `Setting '${key}' not found`);
    throw new Error(`Setting '${key}' not found`);
  }
  // the database stores any value: a setting is trusted to have kept the type of its default
  return value as SettingValue<Key>;
}

/**
 * Retrieves a specific setting value by its key.
 *
 * @param key - The key of the setting to retrieve.
 * @returns The value of the setting, typed as its default value.
 * @throws {Error} If the setting is not found.
 */
export async function getSetting<Key extends SettingKey>(key: Key): Promise<SettingValue<Key>> {
  return readSetting(await getAllSettings(), key);
}

/**
 * Retrieves multiple setting values by their keys.
 *
 * @param keys - The keys of the settings to retrieve.
 * @returns An object where the keys are the requested setting keys and the values are the corresponding setting values.
 * @throws {Error} If any of the requested settings are not found.
 */
export async function getSettings<Key extends SettingKey>(...keys: Key[]): Promise<{ [K in Key]: SettingValue<K> }> {
  const settings = await getAllSettings();
  // filled key by key just below
  const values = {} as { [K in Key]: SettingValue<K> };
  for (const key of keys) values[key] = readSetting(settings, key);
  return values;
}
