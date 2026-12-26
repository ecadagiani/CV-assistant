import { describe, expect, it } from 'vitest';

import { getScrollPosition } from './listGeometry';

describe('getScrollPosition', () => {
  it('should stop at the end when Safari bounces past it', () => {
    const position = getScrollPosition({ clientHeight: 600, scrollHeight: 2000, scrollTop: 1430 });

    expect(position).toStrictEqual({ end: 1400, top: 1400 });
  });

  it('should stop at the top when Safari bounces above it', () => {
    const position = getScrollPosition({ clientHeight: 600, scrollHeight: 2000, scrollTop: -30 });

    expect(position).toStrictEqual({ end: 1400, top: 0 });
  });
});
