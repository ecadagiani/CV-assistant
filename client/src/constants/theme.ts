export type ColorScheme = 'dark' | 'light';

/** What the visitor can choose: a color scheme, or the one of their system. */
export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const satisfies readonly ('system' | ColorScheme)[];

export type ThemePreference = (typeof THEME_PREFERENCES)[number];
