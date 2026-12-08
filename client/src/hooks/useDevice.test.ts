import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDeviceSize } from './useDevice.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Resizes the window of jsdom, and tells the listeners. */
function resizeWindow(width: number) {
  act(() => {
    vi.stubGlobal('innerWidth', width);
    window.dispatchEvent(new Event('resize'));
  });
}

describe('useDeviceSize', () => {
  it('tells whether the window is at most the width, on each resize', () => {
    resizeWindow(1200);
    const { result } = renderHook(() => useDeviceSize(800));
    expect(result.current).toBe(false);

    resizeWindow(800);
    expect(result.current).toBe(true);

    resizeWindow(801);
    expect(result.current).toBe(false);
  });
});
