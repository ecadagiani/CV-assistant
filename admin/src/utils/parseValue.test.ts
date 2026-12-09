import { describe, expect, it } from 'vitest';

import { parseValue, toValueText } from './parseValue.ts';

describe('parseValue', () => {
  it('reads JSON first', () => {
    expect(parseValue('{"enabled":true,"models":["a","b"]}')).toStrictEqual({ enabled: true, models: ['a', 'b'] });
    expect(parseValue('[1, 2]')).toStrictEqual([1, 2]);
    expect(parseValue('"42"')).toBe('42');
    expect(parseValue('12.5')).toBe(12.5);
    expect(parseValue('false')).toBe(false);
    expect(parseValue('null')).toBeNull();
  });

  it('reads an emptied value as 0, which the LLM providers rely on', () => {
    expect(parseValue('')).toBe(0);
    expect(parseValue('   ')).toBe(0);
  });

  it('reads what JSON refuses as a number, as JavaScript does', () => {
    expect(parseValue('0x10')).toBe(16);
    expect(parseValue('Infinity')).toBe(Number.POSITIVE_INFINITY);
    expect(parseValue(' 7 ')).toBe(7);
  });

  it('reads true and false in any case as booleans', () => {
    expect(parseValue('True')).toBe(true);
    expect(parseValue('FALSE')).toBe(false);
  });

  it('leaves any other text a string', () => {
    expect(parseValue('provider:model-name')).toBe('provider:model-name');
    expect(parseValue('{not json')).toBe('{not json');
    expect(parseValue('yes')).toBe('yes');
  });
});

describe('toValueText', () => {
  it('writes an object as indented JSON and a plain string as it is', () => {
    expect(toValueText({ a: [1] })).toBe('{\n  "a": [\n    1\n  ]\n}');
    expect(toValueText('provider:model-name')).toBe('provider:model-name');
    expect(toValueText(3)).toBe('3');
    expect(toValueText(undefined)).toBe('');
  });

  it('quotes a string that would read as another type', () => {
    expect(toValueText('42')).toBe('"42"');
    expect(toValueText('True')).toBe('"True"');
    expect(toValueText('')).toBe('""');
  });

  it.each([
    ['a string', 'some text'],
    ['a numeric string', '0012'],
    ['a boolean string', 'false'],
    ['an empty string', ''],
    ['a number', 0.25],
    ['a boolean', true],
    ['null', null],
    ['an array', ['x', 2, { y: null }]],
    ['an object', { nested: { list: [true] } }],
  ])('is read back by parseValue to the same value: %s', (_label, value) => {
    expect(parseValue(toValueText(value))).toStrictEqual(value);
  });
});
