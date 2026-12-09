import { describe, expect, it } from 'vitest';

import { fromDraft, toDraft } from './formValues.ts';

describe('toDraft', () => {
  it('turns a stored value into the text of its input, and a missing one into an empty text', () => {
    expect(toDraft('boolean', true)).toBe('true');
    expect(toDraft('boolean', 'yes')).toBe('');
    expect(toDraft('number', 12)).toBe('12');
    expect(toDraft('json', [{ a: 1 }])).toBe('[\n  {\n    "a": 1\n  }\n]');
    expect(toDraft('text', undefined)).toBe('');
    expect(toDraft('textarea', { stored: 'object' })).toBe('{"stored":"object"}');
  });

  it('keeps a stored null of a mixed value, which reads back as null', () => {
    expect(toDraft('mixed', null)).toBe('null');
    expect(toDraft('mixed', '12')).toBe('"12"');
  });
});

describe('fromDraft', () => {
  it('converts each kind of draft', () => {
    expect(fromDraft('boolean', 'true')).toStrictEqual({ value: true });
    expect(fromDraft('boolean', '')).toStrictEqual({ value: false });
    expect(fromDraft('number', '42')).toStrictEqual({ value: 42 });
    expect(fromDraft('json', '{"a":[1]}')).toStrictEqual({ value: { a: [1] } });
    expect(fromDraft('select', 'IP')).toStrictEqual({ value: 'IP' });
    expect(fromDraft('text', '')).toStrictEqual({ value: '' });
    expect(fromDraft('mixed', '12')).toStrictEqual({ value: 12 });
    expect(fromDraft('mixed', '')).toStrictEqual({ value: 0 });
  });

  it('leaves an empty number, select or JSON out of the body', () => {
    expect(fromDraft('number', ' ')).toStrictEqual({ skip: true });
    expect(fromDraft('select', '')).toStrictEqual({ skip: true });
    expect(fromDraft('json', '')).toStrictEqual({ skip: true });
  });

  it('gives the error of a draft that does not convert', () => {
    expect(fromDraft('json', '{oops')).toStrictEqual({ error: 'Invalid JSON' });
    expect(fromDraft('number', 'abc')).toStrictEqual({ error: 'Not a number' });
  });
});
