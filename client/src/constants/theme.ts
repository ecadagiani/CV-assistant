export type ColorScheme = 'dark' | 'light';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const satisfies readonly ('system' | ColorScheme)[];

export type ThemePreference = (typeof THEME_PREFERENCES)[number];
