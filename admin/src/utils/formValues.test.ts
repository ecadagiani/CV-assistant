import { describe, expect, it } from 'vitest';

import { fromDraft, toDraft } from './formValues';

describe('toDraft', () => {
  it.each([
    { draft: 'true', input: 'boolean', value: true },
    { draft: '12', input: 'number', value: 12 },
    { draft: '[\n  1\n]', input: 'json', value: [1] },
    { draft: 'IP', input: 'select', value: 'IP' },
    { draft: 'null', input: 'mixed', value: null },
    { draft: '"12"', input: 'mixed', value: '12' },
  ] as const)('should start a $input input from $draft when the stored value is $value', ({ draft, input, value }) => {
    expect(toDraft(input, value)).toBe(draft);
  });

  it.each(['boolean', 'json', 'mixed', 'number', 'select', 'text', 'textarea'] as const)(
    'should start a %s input empty when the document has no value',
    (input) => {
      expect(toDraft(input, undefined)).toBe('');
    },
  );

  it.each([
    { draft: '', input: 'boolean', value: 'yes' },
    { draft: '{"old":"object"}', input: 'textarea', value: { old: 'object' } },
  ] as const)(
    'should start a $input input from "$draft" when an old document holds $value',
    ({ draft, input, value }) => {
      expect(toDraft(input, value)).toBe(draft);
    },
  );
});

describe('fromDraft', () => {
  it.each([
    { draft: 'true', input: 'boolean', value: true },
    { draft: '', input: 'boolean', value: false },
    { draft: '42', input: 'number', value: 42 },
    { draft: '{"a":[1]}', input: 'json', value: { a: [1] } },
    { draft: 'IP', input: 'select', value: 'IP' },
    { draft: '', input: 'text', value: '' },
    { draft: '12', input: 'mixed', value: 12 },
    { draft: '', input: 'mixed', value: 0 },
  ] as const)('should read "$draft" as $value in a $input input', ({ draft, input, value }) => {
    expect(fromDraft(input, draft)).toStrictEqual({ value });
  });

  it.each(['number', 'select', 'json'] as const)('should leave out a %s input when it is empty', (input) => {
    expect(fromDraft(input, '')).toStrictEqual({ skip: true });
  });

  it.each([
    { draft: '{oops', error: 'Invalid JSON', input: 'json' },
    { draft: 'abc', error: 'Not a number', input: 'number' },
  ] as const)('should answer "$error" when a $input input holds "$draft"', ({ draft, error, input }) => {
    expect(fromDraft(input, draft)).toStrictEqual({ error });
  });
});
