/**
 * Stand-in for src/controllers/settingController.js in unit tests, with the default values of
 * src/db.js that the tested code reads. Use it as the factory of a module mock:
 *
 *   vi.mock(import('../controllers/settingController.js'), () => import('../../test/helpers/fakeSettings.ts'));
 *
 * A test may change TEST_SETTINGS; restore the value afterwards.
 */
export const TEST_SETTINGS = {
  DETECT_LANGUAGE_MAX_CHAR: 40,
  DETECT_LANGUAGE_TIMEOUT: 1000,
  DIALOGFLOW_TIMEOUT: 5000,
  EMBEDDING_MODEL_TOKENIZER: 'cl100k_base.json',
  LARGE_MODEL_TOKENIZER: 'o200k_base.json',
  LLM_KNOWLEDGE_COUNT: 10,
  LLM_PREVIOUS_MESSAGE_MAX_LENGTH: 1024,
  LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH: 512,
  LLM_PREVIOUS_MESSAGES_MAX: 5,
  LLM_PREVIOUS_MESSAGES_SUMMARIZED: 2,
  LLM_PROMPT: 'Date: {{datetime}}\nContext:\n{{knowledges}}\nQuestion: {{userQuestion}}',
  LLM_SEMANTIC_CACHE_MAX_DISTANCE: 0.19,
  LLM_TIMEOUT: 10_000,
  NO_SEE_DURATION: 1000 * 60 * 60 * 12,
  OPENAI_EMBEDDING_MODEL: 'test-embedding-model',
  OPENAI_LARGE_MODEL: 'test-large-model',
  OPENAI_SLIM_MODEL: 'test-slim-model',
  SLIM_MODEL_TOKENIZER: 'o200k_base.json',
  USER_CONTACT_BODY_MAX_LENGTH: 8192,
  USER_TEXT_INTENT_MAX_LENGTH: 256,
  USER_TEXT_MAX_LENGTH: 256,
  WAITING_MESSAGE_TIMEOUT: 3000,
};

const settings: Record<string, unknown> = TEST_SETTINGS;

function read(key: string): unknown {
  if (!(key in settings)) throw new Error(`Setting '${key}' not found`);
  return settings[key];
}

export function getAllSettings(): Promise<Record<string, unknown>> {
  return Promise.resolve(settings);
}

export function getSetting(key: string): Promise<unknown> {
  return Promise.resolve().then(() => read(key));
}

export function getSettings(...keys: string[]): Promise<Record<string, unknown>> {
  return Promise.resolve().then(() => Object.fromEntries(keys.map((key) => [key, read(key)])));
}
