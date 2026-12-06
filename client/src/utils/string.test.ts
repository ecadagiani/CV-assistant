import { describe, expect, it } from 'vitest';

import { escapeForId, regexLastIndexOf, sliceWithoutBreakWord } from './string.js';

describe('string utils', () => {
  it('finds the last match of a regex', () => {
    expect(regexLastIndexOf('a b c', /\s/)).toBe(3);
    expect(regexLastIndexOf('abc', /\s/)).toBe(-1);
  });

  it('slices a string without breaking a word', () => {
    expect(sliceWithoutBreakWord('hello wonderful world', 0, 12)).toBe('hello...');
    expect(sliceWithoutBreakWord('short', 0, 12)).toBe('short');
  });

  it('escapes a string for an html id', () => {
    expect(escapeForId('a b/c-d_e')).toBe('a_b_c-d_e');
  });
});
