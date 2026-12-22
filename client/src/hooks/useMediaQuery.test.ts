import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { matchQueries } from '../../test/helpers/matchMedia.ts';
import { useMediaQuery } from './useMediaQuery.ts';

describe('useMediaQuery', () => {
  it('tells whether the query matches, and follows it', () => {
    const { result } = renderHook(() => useMediaQuery('(width < 30rem)'));
    expect(result.current).toBe(false);

    matchQueries('(width < 30rem)');
    expect(result.current).toBe(true);

    matchQueries('(width >= 30rem)');
    expect(result.current).toBe(false);
  });

  it('stops listening on unmount', () => {
    const removeEventListener = vi.fn();
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      addEventListener: vi.fn(),
      matches: true,
      removeEventListener,
    } as unknown as MediaQueryList);

    renderHook(() => useMediaQuery('(width < 30rem)')).unmount();

    expect(removeEventListener).toHaveBeenCalledOnce();
  });
});
