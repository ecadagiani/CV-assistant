import { describe, expect, it } from 'vitest';

import { settingValueSchema } from './valueSchema.ts';

describe('settingValueSchema', () => {
  it.each([
    [9000, 'LLM_TIMEOUT', 9000],
    [0, 'LLM_TIMEOUT', 0],
    [9000, 'LLM_TIMEOUT', '9000'],
    [0.5, 'LLM_KNOWLEDGE_MAX_DISTANCE', '0.5'],
    ['openai:large', 'LLM_LARGE_MODEL', 'openai:large'],
    ['', 'LLM_LARGE_MODEL', ''],
    ['', 'LLM_LARGE_MODEL', 0], // emptied in the admin
    [[1, 'two'], 'NOT_A_DEFAULT_SETTING', [1, 'two']],
  ])('should read %o when %s is stored as %o', (value, key, stored) => {
    expect(settingValueSchema(key).parse(stored)).toStrictEqual(value);
  });

  it.each([
    ['Expected a number', 'LLM_TIMEOUT', '10 000'],
    ['Expected a number', 'LLM_TIMEOUT', ''],
    ['Expected a number', 'LLM_TIMEOUT', ' '],
    ['Expected a number', 'LLM_TIMEOUT', Number.NaN],
    ['Expected a number', 'LLM_TIMEOUT', true],
    ['Expected a number', 'LLM_TIMEOUT', null],
    ['Expected a text', 'LLM_LARGE_MODEL', 4],
    ['Expected a text', 'LLM_LARGE_MODEL', false],
    ['Expected a text', 'LLM_LARGE_MODEL', { model: 'large' }],
  ])('should say "%s" when %s is stored as %o', (message, key, stored) => {
    const { error } = settingValueSchema(key).safeParse(stored);

    expect(error?.issues).toMatchObject([{ message }]);
  });
});
