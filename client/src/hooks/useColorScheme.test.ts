import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ThemePreference } from '../constants/theme.ts';

import { matchQueries } from '../../test/helpers/matchMedia.ts';
import { useColorScheme } from './useColorScheme.ts';

const DARK = '(prefers-color-scheme: dark)';

describe('useColorScheme', () => {
  it('follows the system, also when it changes', () => {
    const { result } = renderHook(() => useColorScheme('system'));
    expect(result.current).toBe('light');

    matchQueries(DARK);
    expect(result.current).toBe('dark');
  });

  it('keeps the choice of the visitor, whatever the system says', () => {
    matchQueries(DARK);
    const { rerender, result } = renderHook(useColorScheme, { initialProps: 'light' as ThemePreference });
    expect(result.current).toBe('light');

    matchQueries();
    rerender('dark');
    expect(result.current).toBe('dark');
  });
});
