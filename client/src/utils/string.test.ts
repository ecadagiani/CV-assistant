import { describe, expect, it } from 'vitest';

import { escapeForId, regexLastIndexOf, sliceWithoutBreakWord } from './string.ts';

describe('string utils', () => {
  it('finds the last match of a regex', () => {
    expect(regexLastIndexOf('a b c', /\s/)).toBe(3);
    expect(regexLastIndexOf('abc', /\s/)).toBe(-1);
  });

  it('searches from the start when the start position is negative', () => {
    expect(regexLastIndexOf('a b c', /\s/, -5)).toBe(-1);
    expect(regexLastIndexOf(' a b', /\s/, -5)).toBe(0);
  });

  it('slices a string without breaking a word', () => {
    expect(sliceWithoutBreakWord('hello wonderful world', 0, 12)).toBe('hello...');
    expect(sliceWithoutBreakWord('short', 0, 12)).toBe('short');
  });

  it('cuts a text without whitespace at the length instead of dropping it', () => {
    expect(sliceWithoutBreakWord('abcdefghijklmnop', 0, 5)).toBe('abcde...');
    expect(sliceWithoutBreakWord('https://example.com/a-very-long-path', 0, 12)).toBe('https://exam...');
    expect(sliceWithoutBreakWord(' abcdefghij', 0, 5)).toBe(' abcd...');
  });

  it('escapes a string for an html id', () => {
    expect(escapeForId('a b/c-d_e')).toBe('a_b_c-d_e');
  });
});
