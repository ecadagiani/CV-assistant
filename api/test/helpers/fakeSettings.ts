/**
 * Stand-in for src/controllers/settingController/index.ts in unit tests: the defaults of
 * src/controllers/settingController/defaults/index.ts, as a database freshly initialized would hold them, with a short prompt
 * template. Mocked for every unit test in test/unit/setup.ts.
 *
 * A test may change TEST_SETTINGS; restore the value afterwards.
 */
import type { SettingKey, SettingValue } from '../../src/controllers/settingController/defaults/index.ts';

import { DEFAULT_SETTINGS } from '../../src/controllers/settingController/defaults/index.ts';

type Settings = { [Key in SettingKey]: SettingValue<Key> } & Record<string, unknown>;

export const TEST_SETTINGS = {
  ...Object.fromEntries(DEFAULT_SETTINGS.map(({ key, value }) => [key, value])),
  LLM_PROMPT: 'Date: {{datetime}}\nContext:\n{{knowledges}}\nQuestion: {{userQuestion}}',
  // Object.fromEntries loses the keys: the defaults hold every one of them
} as Settings;

function read<Key extends SettingKey>(key: Key): SettingValue<Key> {
  if (!(key in TEST_SETTINGS)) throw new Error(`Setting '${key}' not found`);
  // the same trust as the real module: a setting has the type of its default
  return (TEST_SETTINGS as Record<string, unknown>)[key] as SettingValue<Key>;
}

/** The cache of the real module has no counterpart here: TEST_SETTINGS is read on every call. */
export function clearSettingsCache(): void {
  // nothing cached
}

export function getAllSettings(): Promise<Record<string, unknown>> {
  return Promise.resolve(TEST_SETTINGS);
}

export function getSetting<Key extends SettingKey>(key: Key): Promise<SettingValue<Key>> {
  return Promise.resolve().then(() => read(key));
}

export function getSettings<Key extends SettingKey>(...keys: Key[]): Promise<{ [K in Key]: SettingValue<K> }> {
  return Promise.resolve().then(() => {
    // filled key by key just below
    const values = {} as { [K in Key]: SettingValue<K> };
    for (const key of keys) values[key] = read(key);
    return values;
  });
}

/** Same contract as the real saveNewSetting: adds the key only when it does not exist yet. */
export function saveNewSetting(key: string, value: unknown): Promise<boolean> {
  if (key in TEST_SETTINGS) return Promise.resolve(false);
  (TEST_SETTINGS as Record<string, unknown>)[key] = value;
  return Promise.resolve(true);
}
