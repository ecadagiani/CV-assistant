/**
 * Changes a setting of the API under test, for the integration tests: they run on the real setting controller.
 */
import { getAllSettings } from '../../../src/controllers/settingController/index.ts';

/**
 * Runs the callback with another value for one setting, then restores it. getAllSettings() returns the live cache
 * that getSetting reads: if it ever returns a copy, the callback runs with the stored value.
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
