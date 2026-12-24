import { describe, expect, it } from 'vitest';

import { cutAfterWord, sliceAddEllipsis } from './string.ts';

describe('cutAfterWord', () => {
  it.each([
    { expected: 'one two', limit: 5, text: 'one two three' },
    { expected: 'one two', limit: 7, text: 'one two three' },
    { expected: 'one two three', limit: 8, text: 'one two three' },
    { expected: 'one two three', limit: 50, text: 'one two three' },
    { expected: 'abcdefghijklmnopqrstuvw', limit: 3, text: 'abcdefghijklmnopqrstuvwxyz' },
  ])('should give "$expected" when the limit of "$text" is $limit', ({ expected, limit, text }) => {
    expect(cutAfterWord(text, limit)).toBe(expected);
  });
});

describe('sliceAddEllipsis', () => {
  it('should end the text with an ellipsis when words are missing', () => {
    expect(sliceAddEllipsis('one two three', 5)).toBe('one two...');
  });

  it('should return the text as it is when it fits', () => {
    expect(sliceAddEllipsis('one two', 50)).toBe('one two');
  });
});
