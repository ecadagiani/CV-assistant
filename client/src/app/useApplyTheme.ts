import { useAtomValue } from 'jotai';
import { useLayoutEffect } from 'react';

import { themePreferenceState } from 'src/store/settings';

/**
 * Applies the theme of the visitor to the page, and to the bars of their browser. public/theme.js does the same before
 * the first paint, with the choice that they had saved.
 */
export function useApplyTheme(): void {
  const preference = useAtomValue(themePreferenceState);

  useLayoutEffect(
    function applyTheme() {
      const root = document.documentElement;
      if (preference === 'system') delete root.dataset['theme'];
      else root.dataset['theme'] = preference;

      for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
        const scheme = meta.dataset['scheme'] ?? '';
        if (preference === 'system') meta.media = `(prefers-color-scheme: ${scheme})`;
        else meta.media = scheme === preference ? 'all' : 'not all';
      }
    },
    [preference],
  );
}
