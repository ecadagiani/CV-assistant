/**
 * Stand-in for src/controllers/settingController/index.js in unit tests: the defaults of
 * src/controllers/settingController/defaults/index.js, as a database freshly initialized would hold them, with a short prompt
 * template. Mocked for every unit test in test/unit/setup.ts.
 *
 * A test may change TEST_SETTINGS; restore the value afterwards.
 */
import { DEFAULT_SETTINGS } from '../../src/controllers/settingController/defaults/index.js';

// the keys the tests read or change, typed; any other default stays reachable through getSetting
interface TypedSettings {
  LLM_EMBEDDING_MODEL: string;
  LLM_EMBEDDING_SIZE: number;
  LLM_PREVIOUS_MESSAGE_MAX_LENGTH: number;
  LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH: number;
  LLM_PROMPT: string;
  LLM_REASONING_EFFORT: number | string;
  LLM_TIMEOUT: number;
  USER_TEXT_INTENT_MAX_LENGTH: number;
  USER_TEXT_MAX_LENGTH: number;
  WAITING_MESSAGE_TIMEOUT: number;
}

export const TEST_SETTINGS = {
  ...Object.fromEntries(DEFAULT_SETTINGS.map(({ key, value }) => [key, value])),
  LLM_PROMPT: 'Date: {{datetime}}\nContext:\n{{knowledges}}\nQuestion: {{userQuestion}}',
} as Record<string, unknown> & TypedSettings;

function read(key: string): unknown {
  if (!(key in TEST_SETTINGS)) throw new Error(`Setting '${key}' not found`);
  return TEST_SETTINGS[key];
}

/** The cache of the real module has no counterpart here: TEST_SETTINGS is read on every call. */
export function clearSettingsCache(): void {
  // nothing cached
}

export function getAllSettings(): Promise<Record<string, unknown>> {
  return Promise.resolve(TEST_SETTINGS);
}

export function getSetting(key: string): Promise<unknown> {
  return Promise.resolve().then(() => read(key));
}

export function getSettings(...keys: string[]): Promise<Record<string, unknown>> {
  return Promise.resolve().then(() => Object.fromEntries(keys.map((key) => [key, read(key)])));
}

/** Same contract as the real saveNewSetting: adds the key only when it does not exist yet. */
export function saveNewSetting(key: string, value: unknown): Promise<boolean> {
  if (key in TEST_SETTINGS) return Promise.resolve(false);
  TEST_SETTINGS[key] = value;
  return Promise.resolve(true);
}
