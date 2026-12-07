/**
 * Settings stored in MongoDB (src/controllers/settingController/index.js, defaults in src/controllers/settingController/defaults/index.js):
 * edited in AdminJS, cached in memory for one hour.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_SETTINGS } from '../../src/controllers/settingController/defaults/index.js';
import {
  getAllSettings,
  getSetting,
  getSettings,
  saveNewSetting,
} from '../../src/controllers/settingController/index.js';
import Setting from '../../src/models/setting/index.js';
import { initDatabase } from '../../src/startup/index.js';
import { useTestDatabase } from '../helpers/database.ts';
import { HOUR } from '../helpers/time.ts';

useTestDatabase();

afterEach(() => {
  vi.useRealTimers();
});

describe('settings', () => {
  it('inserts the default settings at startup', async () => {
    expect(await getSettings('DIALOGFLOW_TIMEOUT', 'OPENAI_LARGE_MODEL', 'LLM_TIMEOUT')).toStrictEqual({
      DIALOGFLOW_TIMEOUT: 5000,
      LLM_TIMEOUT: 10_000,
      OPENAI_LARGE_MODEL: 'test-large-model', // from OPENAI_DEFAULT_LARGE_MODEL
    });
    expect(await getSetting('LLM_PROMPT')).toContain('{{knowledges}}');
    const keys = DEFAULT_SETTINGS.map(({ key }) => key);
    expect(await Setting.countDocuments({ key: { $in: keys } })).toBe(keys.length);
  });

  it('keeps a value edited in the database when the server starts again', async () => {
    await Setting.updateOne({ key: 'WAITING_MESSAGE_TIMEOUT' }, { value: 1234 });

    await initDatabase();

    expect((await Setting.findOne({ key: 'WAITING_MESSAGE_TIMEOUT' }).lean())?.value).toBe(1234);
  });

  it('serves a value edited in the database only after the one-hour cache expires', async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] });
    await getAllSettings(); // fills the cache
    await Setting.updateOne({ key: 'DETECT_LANGUAGE_MAX_CHAR' }, { value: 99 });

    expect(await getSetting('DETECT_LANGUAGE_MAX_CHAR')).toBe(40);

    vi.advanceTimersByTime(HOUR + 1);
    expect(await getSetting('DETECT_LANGUAGE_MAX_CHAR')).toBe(99);
  });

  it('throws on an unknown key', async () => {
    await expect(getSetting('NOT_A_SETTING')).rejects.toThrow("Setting 'NOT_A_SETTING' not found");
    await expect(getSettings('LLM_TIMEOUT', 'NOT_A_SETTING')).rejects.toThrow("Setting 'NOT_A_SETTING' not found");
  });

  it('saves a new setting once, and serves it from the cache at once', async () => {
    expect(await saveNewSetting('TEST_SETTING', 'first', 'A test setting')).toBe(true);
    expect(await saveNewSetting('TEST_SETTING', 'second')).toBe(false);

    expect(await getSetting('TEST_SETTING')).toBe('first');
    expect(await Setting.findOne({ key: 'TEST_SETTING' }).lean()).toMatchObject({
      description: 'A test setting',
      value: 'first',
    });
  });
});
