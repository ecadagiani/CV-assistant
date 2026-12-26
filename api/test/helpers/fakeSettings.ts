/**
 * The setting controller of the unit tests (test/unit/setup.ts): each setting has its default value. A test whose
 * result depends on a setting gives it, by mocking the function that its code calls:
 *
 *     vi.mocked(getSetting).mockResolvedValue(20);
 *     vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_TIMEOUT: 20 });
 */
import { vi } from 'vitest';

import type { SettingKey, SettingValue } from '../../src/controllers/settingController/defaults.ts';

import { DEFAULT_SETTINGS } from '../../src/controllers/settingController/defaults.ts';

export const SETTINGS = Object.fromEntries(DEFAULT_SETTINGS.map(({ key, value }) => [key, value])) as {
  [Key in SettingKey]: SettingValue<Key>;
};

export const getSetting = vi.fn((key: SettingKey) => Promise.resolve(SETTINGS[key]));
export const getSettings = vi.fn(() => Promise.resolve(SETTINGS));
export const getAllSettings = vi.fn(() => Promise.resolve(SETTINGS));
export const saveNewSetting = vi.fn(() => Promise.resolve(false));
export const clearSettingsCache = vi.fn();
