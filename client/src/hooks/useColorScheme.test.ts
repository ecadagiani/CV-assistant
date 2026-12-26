import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { matchQueries } from '../../test/helpers/matchMedia';
import { useColorScheme } from './useColorScheme';

describe('useColorScheme', () => {
  it('should be light when the visitor follows a light system', () => {
    const { result } = renderHook(() => useColorScheme('system'));

    expect(result.current).toBe('light');
  });

  it('should be dark when the visitor follows a dark system', () => {
    matchQueries('(prefers-color-scheme: dark)');

    const { result } = renderHook(() => useColorScheme('system'));

    expect(result.current).toBe('dark');
  });

  it('should be light when the visitor chose it on a dark system', () => {
    matchQueries('(prefers-color-scheme: dark)');

    const { result } = renderHook(() => useColorScheme('light'));

    expect(result.current).toBe('light');
  });

  it('should be dark when the visitor chose it on a light system', () => {
    const { result } = renderHook(() => useColorScheme('dark'));

    expect(result.current).toBe('dark');
  });
});
