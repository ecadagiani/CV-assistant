import { describe, expect, it } from 'vitest';

import { limitStringByDelimitor, sliceAddEllipsis } from './string.ts';

describe('limitStringByDelimitor', () => {
  it('goes onward to the end of the word that crosses the limit', () => {
    expect(limitStringByDelimitor('one two three four', 5)).toBe('one two');
  });

  it('caps the onward overflow at maxOnwardSize', () => {
    expect(limitStringByDelimitor(`ab ${'c'.repeat(50)}`, 4, ' ', true, 3)).toBe('ab cccc'); // limit 4 + 3 characters
  });

  it('stops before the word that would cross the limit when not onward', () => {
    expect(limitStringByDelimitor('one two three four', 9, ' ', false)).toBe('one two');
  });

  it('splits on another delimiter', () => {
    expect(limitStringByDelimitor('a,bb,ccc', 3, ',')).toBe('a,bb');
  });
});

describe('sliceAddEllipsis', () => {
  it('adds an ellipsis only when the text was cut', () => {
    expect(sliceAddEllipsis('one two three four', 5)).toBe('one two...');
    expect(sliceAddEllipsis('one two', 50)).toBe('one two');
  });
});
