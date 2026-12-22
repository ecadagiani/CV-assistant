import type { ColorScheme, ThemePreference } from 'src/constants/theme';

import { useMediaQuery } from './useMediaQuery';

/** The colors that the page shows: those the visitor chose, or those of their system. */
export function useColorScheme(preference: ThemePreference): ColorScheme {
  const isSystemDark = useMediaQuery('(prefers-color-scheme: dark)');
  if (preference !== 'system') return preference;
  return isSystemDark ? 'dark' : 'light';
}
