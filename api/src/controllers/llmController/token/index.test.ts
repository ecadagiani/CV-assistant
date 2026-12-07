/** Token counts with the tiktoken encoder of each model setting (o200k_base or cl100k_base by default). */
import { describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import * as token from './index.js';

// the JSDoc of this async function does not say it returns a promise
const getTokensLength = token.getTokensLength as (text: string, model: string) => Promise<number>;

vi.mock(import('../../../utils/files/index.js'), async (importOriginal) => {
  const files = await importOriginal();
  return { ...files, readJson: vi.fn(files.readJson) };
});

// a sentence that the two encoders cut differently
const TEXT = "Bonjour, comment allez-vous aujourd'hui ?";

describe('getTokensLength', () => {
  it('counts the tokens with the tokenizer of the model', async () => {
    expect(await getTokensLength(TEXT, 'test-slim-model')).toBe(8); // o200k_base
    expect(await getTokensLength(TEXT, 'test-large-model')).toBe(8); // o200k_base
    expect(await getTokensLength(TEXT, TEST_SETTINGS.OPENAI_EMBEDDING_MODEL)).toBe(9); // cl100k_base
  });

  it('loads each encoder once', async () => {
    // the encoders are cached in the module: start from a fresh one
    vi.resetModules();
    const files = await import('../../../utils/files/index.js');
    const fresh = await import('./index.js');
    const count = fresh.getTokensLength as typeof getTokensLength;

    for (let i = 0; i < 2; i++) {
      await count(TEXT, 'test-slim-model');
      await count(TEXT, 'test-large-model');
      await count(TEXT, TEST_SETTINGS.OPENAI_EMBEDDING_MODEL);
    }

    expect(vi.mocked(files.readJson).mock.calls).toStrictEqual([
      ['node_modules/tiktoken/encoders/o200k_base.json'],
      ['node_modules/tiktoken/encoders/o200k_base.json'],
      ['node_modules/tiktoken/encoders/cl100k_base.json'],
    ]);
  });

  it('throws on a model that is not one of the three model settings', async () => {
    // streamLlmResponse counts the tokens of its answer this way: a model outside the three
    // settings makes the stream fail after the whole answer was sent
    await expect(getTokensLength('Hello', 'another-model')).rejects.toThrow('Invalid model');
  });
});
