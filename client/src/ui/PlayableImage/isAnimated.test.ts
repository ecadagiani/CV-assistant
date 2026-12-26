import { describe, expect, it } from 'vitest';

import { isAnimated } from './isAnimated';

describe('isAnimated', () => {
  it.each([
    { expected: true, src: '/robot.gif' },
    { expected: true, src: '/robot.GIF?v=2' },
    { expected: false, src: '/robot.jpg' },
    { expected: false, src: '/robot.gifts.png' },
  ])('should be $expected when the address is $src', ({ expected, src }) => {
    expect(isAnimated(src)).toBe(expected);
  });
});
