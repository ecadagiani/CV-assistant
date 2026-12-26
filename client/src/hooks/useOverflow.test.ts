import { describe, expect, it } from 'vitest';

import { hasOverflow } from './useOverflow';

describe('hasOverflow', () => {
  it.each([
    [false, 'the content fits', { scrollHeight: 600, scrollWidth: 400 }],
    [false, 'the browser rounds the sizes up', { scrollHeight: 601, scrollWidth: 401 }],
    [true, 'the content is higher', { scrollHeight: 700, scrollWidth: 400 }],
    [true, 'the content is wider', { scrollHeight: 600, scrollWidth: 480 }],
  ])('should be %s when %s', (expected, _case, content) => {
    expect(hasOverflow({ clientHeight: 600, clientWidth: 400, ...content })).toBe(expected);
  });
});
