import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { matchQueries } from '../../test/helpers/matchMedia';
import { useMediaQuery } from './useMediaQuery';

describe('useMediaQuery', () => {
  it('should be true when the query matches', () => {
    matchQueries('(width < 30rem)');

    const { result } = renderHook(() => useMediaQuery('(width < 30rem)'));

    expect(result.current).toBe(true);
  });

  it('should be false when only another query matches', () => {
    matchQueries('(width >= 30rem)');

    const { result } = renderHook(() => useMediaQuery('(width < 30rem)'));

    expect(result.current).toBe(false);
  });

  it('should follow the query when it starts to match', () => {
    const { result } = renderHook(() => useMediaQuery('(width < 30rem)'));

    matchQueries('(width < 30rem)');

    expect(result.current).toBe(true);
  });

  it('should stop listening when the component goes', () => {
    const removeEventListener = vi.fn();
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      addEventListener: vi.fn(),
      matches: true,
      removeEventListener,
    } as unknown as MediaQueryList);
    const { unmount } = renderHook(() => useMediaQuery('(width < 30rem)'));

    unmount();

    expect(removeEventListener).toHaveBeenCalledOnce();
  });
});
