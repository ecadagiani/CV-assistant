/**
 * Settings stored in MongoDB (src/controllers/settingController/index.ts, defaults in src/controllers/settingController/defaults.ts):
 * edited in the admin, cached in memory for one hour.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SettingKey } from '../../src/controllers/settingController/defaults.ts';

import { DEFAULT_SETTINGS } from '../../src/controllers/settingController/defaults.ts';
import {
  clearSettingsCache,
  getAllSettings,
  getSetting,
  getSettings,
  saveNewSetting,
} from '../../src/controllers/settingController/index.ts';
import { SettingModel } from '../../src/models/setting.ts';
import { initDatabase } from '../../src/startup/index.ts';
import { HOUR } from '../helpers/time.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

// a key the types forbid, as a typo in JavaScript would give
const UNKNOWN_KEY = 'NOT_A_SETTING' as SettingKey;

afterEach(() => {
  vi.useRealTimers();
});

describe('settings', () => {
  it('inserts the default settings at startup', async () => {
    expect(
      await getSettings('DIALOGFLOW_TIMEOUT', 'LLM_LARGE_MODEL', 'LLM_REASONING_EFFORT', 'LLM_TIMEOUT'),
    ).toStrictEqual({
      DIALOGFLOW_TIMEOUT: 5000,
      LLM_LARGE_MODEL: 'openai:gpt-6.2-sol',
      LLM_REASONING_EFFORT: '', // an empty value is stored: the provider's default
      LLM_TIMEOUT: 10_000,
    });
    expect(await getSetting('LLM_PROMPT')).toContain('{{knowledges}}');
    const keys = DEFAULT_SETTINGS.map(({ key }) => key);
    expect(await SettingModel.countDocuments({ key: { $in: keys } })).toBe(keys.length);
  });

  it('keeps a value edited in the database when the server starts again', async () => {
    await SettingModel.updateOne({ key: 'WAITING_MESSAGE_TIMEOUT' }, { value: 1234 });

    await initDatabase();

    expect((await SettingModel.findOne({ key: 'WAITING_MESSAGE_TIMEOUT' }).lean())?.value).toBe(1234);
  });

  it('serves a value edited in the database only after the one-hour cache expires', async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] });
    await getAllSettings(); // fills the cache
    await SettingModel.updateOne({ key: 'DETECT_LANGUAGE_MAX_CHAR' }, { value: 99 });

    expect(await getSetting('DETECT_LANGUAGE_MAX_CHAR')).toBe(40);

    vi.advanceTimersByTime(HOUR + 1);
    expect(await getSetting('DETECT_LANGUAGE_MAX_CHAR')).toBe(99);
  });

  it('serves a value edited in the database at once after clearSettingsCache, as the admin calls it', async () => {
    await getAllSettings(); // fills the cache
    await SettingModel.updateOne({ key: 'DETECT_LANGUAGE_TIMEOUT' }, { value: 1500 });

    clearSettingsCache();

    expect(await getSetting('DETECT_LANGUAGE_TIMEOUT')).toBe(1500);
  });

  it('renames the OPENAI_* settings of a former database to LLM_*, keeping their values', async () => {
    await SettingModel.deleteMany({ key: { $in: ['LLM_SLIM_MODEL', 'LLM_EMBEDDING_SIZE'] } });
    await SettingModel.create([
      { description: 'OpenAI slim model to use', key: 'OPENAI_SLIM_MODEL', value: 'gpt-edited' },
      { description: 'Size of OpenAI embeddings', key: 'OPENAI_EMBEDDING_SIZE', value: 1536 },
      // LLM_LARGE_MODEL exists: its legacy key stays as it is
      { description: 'OpenAI large model to use', key: 'OPENAI_LARGE_MODEL', value: 'gpt-ignored' },
    ]);

    await initDatabase();

    expect(await getSettings('LLM_SLIM_MODEL', 'LLM_EMBEDDING_SIZE', 'LLM_LARGE_MODEL')).toStrictEqual({
      LLM_EMBEDDING_SIZE: 1536,
      LLM_LARGE_MODEL: 'openai:gpt-6.2-sol',
      LLM_SLIM_MODEL: 'openai:gpt-edited',
    });
    expect(await SettingModel.findOne({ key: 'LLM_SLIM_MODEL' }).lean()).toMatchObject({
      description: DEFAULT_SETTINGS.find(({ key }) => key === 'LLM_SLIM_MODEL')?.description,
    });
    expect(await SettingModel.exists({ key: { $in: ['OPENAI_SLIM_MODEL', 'OPENAI_EMBEDDING_SIZE'] } })).toBeNull();
    expect(await SettingModel.exists({ key: 'OPENAI_LARGE_MODEL' })).not.toBeNull();
  });

  it('throws on an unknown key', async () => {
    await expect(getSetting(UNKNOWN_KEY)).rejects.toThrow("Setting 'NOT_A_SETTING' not found");
    await expect(getSettings('LLM_TIMEOUT', UNKNOWN_KEY)).rejects.toThrow("Setting 'NOT_A_SETTING' not found");
  });

  it('saves a new setting once, and serves it from the cache at once', async () => {
    expect(await saveNewSetting('TEST_SETTING', 'first', 'A test setting')).toBe(true);
    expect(await saveNewSetting('TEST_SETTING', 'second')).toBe(false);

    expect(await getSetting('TEST_SETTING' as SettingKey)).toBe('first');
    expect(await SettingModel.findOne({ key: 'TEST_SETTING' }).lean()).toMatchObject({
      description: 'A test setting',
      value: 'first',
    });
  });
});
