import type { ColorScheme, ThemePreference } from 'src/constants/theme';

import { useMediaQuery } from './useMediaQuery';

export function useColorScheme(preference: ThemePreference): ColorScheme {
  const isSystemDark = useMediaQuery('(prefers-color-scheme: dark)');
  if (preference !== 'system') return preference;
  return isSystemDark ? 'dark' : 'light';
}
