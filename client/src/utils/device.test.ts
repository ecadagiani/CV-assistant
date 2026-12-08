import { afterEach, describe, expect, it, vi } from 'vitest';

import { isMobileUserAgent } from './device.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isMobileUserAgent', () => {
  it('tells a phone from a desktop browser by the user agent', () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    });
    expect(isMobileUserAgent()).toBe(true);

    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    });
    expect(isMobileUserAgent()).toBe(false);
  });
});
