import { describe, expect, it } from 'vitest';

import { isComposing } from './keyboard';

describe('isComposing', () => {
  it.each([
    [false, 'the page', { key: 'Enter' }],
    [true, 'a composition', { isComposing: true, key: 'Enter' }],
    [true, 'a composition that Safari says is over', { key: 'Enter', keyCode: 229 }],
  ])('should be %s when the key belongs to %s', (expected, _case, key) => {
    expect(isComposing(new KeyboardEvent('keydown', key))).toBe(expected);
  });
});
