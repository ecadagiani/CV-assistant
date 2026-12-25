/** The settings: stored in MongoDB, edited in the admin, and read by the API from a copy that it keeps for an hour. */
import { describe, expect, it, onTestFinished, vi } from 'vitest';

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
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

// the types forbid it, but not a typo in a script
const UNKNOWN_KEY = 'NOT_A_SETTING' as SettingKey;

describe('a setting, when the API starts', () => {
  it('should get its default value when the database does not have it', async () => {
    const settings = await getSettings('DIALOGFLOW_TIMEOUT', 'LLM_LARGE_MODEL', 'LLM_REASONING_EFFORT', 'LLM_TIMEOUT');

    expect(settings).toStrictEqual({
      DIALOGFLOW_TIMEOUT: 5000,
      LLM_LARGE_MODEL: 'openai:gpt-6.2-sol',
      LLM_REASONING_EFFORT: '', // up to the provider
      LLM_TIMEOUT: 10_000,
    });
    expect(await getSetting('LLM_PROMPT')).toContain('{{knowledges}}');
    const keys = DEFAULT_SETTINGS.map(({ key }) => key);
    expect(await SettingModel.countDocuments({ key: { $in: keys } })).toBe(keys.length);
  });

  it('should keep its value when the admin edited it', async () => {
    await SettingModel.updateOne({ key: 'WAITING_MESSAGE_TIMEOUT' }, { value: 1234 });

    await initDatabase();

    expect((await SettingModel.findOne({ key: 'WAITING_MESSAGE_TIMEOUT' }).lean())?.value).toBe(1234);
  });

  it('should be renamed, with its value, when the database still has it as OPENAI_*', async () => {
    await SettingModel.deleteMany({ key: { $in: ['LLM_SLIM_MODEL', 'LLM_EMBEDDING_SIZE'] } });
    await SettingModel.create([
      { description: 'OpenAI slim model to use', key: 'OPENAI_SLIM_MODEL', value: 'gpt-edited' },
      { description: 'Size of OpenAI embeddings', key: 'OPENAI_EMBEDDING_SIZE', value: 1536 },
      // left as it is: LLM_LARGE_MODEL exists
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
});

describe('a setting, when the API reads it', () => {
  it('should keep its old value for an hour when it changes in the database alone', async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    await getAllSettings(); // the copy starts here
    await SettingModel.updateOne({ key: 'DETECT_LANGUAGE_MAX_CHAR' }, { value: 99 });

    expect(await getSetting('DETECT_LANGUAGE_MAX_CHAR')).toBe(40);

    vi.advanceTimersByTime(3_600_001);
    expect(await getSetting('DETECT_LANGUAGE_MAX_CHAR')).toBe(99);
  });

  it('should have its new value at once when the copy is cleared, as an edit in the admin does', async () => {
    await getAllSettings(); // the copy starts here
    await SettingModel.updateOne({ key: 'DETECT_LANGUAGE_TIMEOUT' }, { value: 1500 });

    clearSettingsCache();

    expect(await getSetting('DETECT_LANGUAGE_TIMEOUT')).toBe(1500);
  });

  it('should throw when its key is unknown', async () => {
    await expect(getSetting(UNKNOWN_KEY)).rejects.toThrow("Setting 'NOT_A_SETTING' not found");
    await expect(getSettings('LLM_TIMEOUT', UNKNOWN_KEY)).rejects.toThrow("Setting 'NOT_A_SETTING' not found");
  });

  it('should have its value at once when it is new, and not take another one from a second save', async () => {
    const isFirstSaved = await saveNewSetting('TEST_SETTING', 'first', 'A test setting');
    const isSecondSaved = await saveNewSetting('TEST_SETTING', 'second');

    expect([isFirstSaved, isSecondSaved]).toStrictEqual([true, false]);
    expect(await getSetting('TEST_SETTING' as SettingKey)).toBe('first');
    expect(await SettingModel.findOne({ key: 'TEST_SETTING' }).lean()).toMatchObject({
      description: 'A test setting',
      value: 'first',
    });
  });
});
