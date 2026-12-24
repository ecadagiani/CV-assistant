import { getAllSettings } from '../../../src/controllers/settingController/index.ts';

/**
 * Runs the callback with another value for one setting, then restores it. It writes in the cache of the settings, which
 * getAllSettings returns: with a copy, the callback would run with the stored value.
 */
export async function withSetting<Result>(
  key: string,
  value: unknown,
  callback: () => Promise<Result>,
): Promise<Result> {
  const settings = await getAllSettings();
  const previous = settings[key];
  settings[key] = value;
  try {
    return await callback();
  } finally {
    settings[key] = previous;
  }
}
