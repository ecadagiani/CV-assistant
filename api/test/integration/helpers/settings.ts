/** Another value for a setting, for the time of a test. */
import { onTestFinished } from 'vitest';

import type { SettingKey } from '../../../src/controllers/settingController/defaults.ts';

import { getAllSettings } from '../../../src/controllers/settingController/index.ts';

/** Changes a setting until the end of the test: only in the cache that the whole API reads, not in MongoDB. */
export async function changeSetting(key: SettingKey, value: unknown): Promise<void> {
  const settings = await getAllSettings(); // the cache itself, not a copy
  const previousValue = settings[key];
  settings[key] = value;
  onTestFinished(() => {
    settings[key] = previousValue;
  });
}
