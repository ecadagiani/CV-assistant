/** The real setting controller, which test/unit/setup.ts replaces in the other tests. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { logError } from '../../utils/logger.ts';
import { clearSettingsCache, getSetting, saveNewSetting } from './index.ts';

const SettingModel = vi.hoisted(() => ({ create: vi.fn(), exists: vi.fn(), find: vi.fn() }));
vi.mock('../../models/setting.ts', () => ({ SettingModel }));
vi.unmock('./index.ts');

beforeEach(() => {
  clearSettingsCache();
});

describe('getSetting', () => {
  it('should read the database once when it is called twice', async () => {
    SettingModel.find.mockResolvedValue([{ key: 'LLM_TIMEOUT', value: 9000 }]);

    await getSetting('LLM_TIMEOUT');
    await getSetting('LLM_TIMEOUT');

    expect(SettingModel.find).toHaveBeenCalledOnce();
  });

  it('should log its key, but not its value, when the stored one has the wrong type', async () => {
    SettingModel.find.mockResolvedValue([{ key: 'LLM_TIMEOUT', value: '10 000' }]);

    await getSetting('LLM_TIMEOUT');

    expect(logError).toHaveBeenCalledExactlyOnceWith(
      {},
      "Setting 'LLM_TIMEOUT' has a value of the wrong type: its default is used instead",
    );
  });
});

describe('saveNewSetting', () => {
  it('should leave the other settings readable when the cache has just been emptied', async () => {
    SettingModel.find.mockResolvedValue([{ key: 'LLM_TIMEOUT', value: 9000 }]);
    await getSetting('LLM_TIMEOUT');
    clearSettingsCache();

    await saveNewSetting('LLM_SLIM_MODEL', 'openai:new');

    expect(await getSetting('LLM_TIMEOUT')).toBe(9000);
  });

  it('should make the new setting readable at once when the cache is full', async () => {
    SettingModel.find
      .mockResolvedValueOnce([{ key: 'LLM_TIMEOUT', value: 9000 }])
      .mockResolvedValueOnce([{ key: 'LLM_SLIM_MODEL', value: 'openai:new' }]);
    await getSetting('LLM_TIMEOUT');

    await saveNewSetting('LLM_SLIM_MODEL', 'openai:new');

    expect(await getSetting('LLM_SLIM_MODEL')).toBe('openai:new');
  });
});
