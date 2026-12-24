import { describe, expect, it } from 'vitest';

import { parseValue, toValueText } from './parseValue';

describe('parseValue', () => {
  it.each([
    ['{"enabled":true,"models":["a","b"]}', { enabled: true, models: ['a', 'b'] }],
    ['[1, 2]', [1, 2]],
    ['"42"', '42'],
    ['12.5', 12.5],
    ['false', false],
    ['null', null],
  ])('should read %s as JSON', (text, value) => {
    expect(parseValue(text)).toStrictEqual(value);
  });

  it.each([
    ['0x10', 16],
    [' 7 ', 7],
    ['', 0],
    ['   ', 0],
  ])('should read "%s" as the number %d', (text, value) => {
    expect(parseValue(text)).toBe(value);
  });

  it.each([
    ['True', true],
    ['FALSE', false],
  ])('should read %s as the boolean %s, whatever its case', (text, value) => {
    expect(parseValue(text)).toBe(value);
  });

  it.each(['provider:model-name', '{not json', 'yes', 'Infinity'])('should leave "%s" as a text', (text) => {
    expect(parseValue(text)).toBe(text);
  });
});

describe('toValueText', () => {
  it.each([
    [undefined, ''],
    [null, 'null'],
    [3, '3'],
    [true, 'true'],
    ['provider:model-name', 'provider:model-name'],
    [{ a: [1] }, '{\n  "a": [\n    1\n  ]\n}'],
  ])('should write %j as %j', (value, text) => {
    expect(toValueText(value)).toBe(text);
  });

  it.each([
    ['42', '"42"'],
    ['0012', '"0012"'],
    ['True', '"True"'],
    ['', '""'],
  ])('should put the text "%s" in quotes, for it to be read back as a text', (value, text) => {
    expect(toValueText(value)).toBe(text);
  });
});
