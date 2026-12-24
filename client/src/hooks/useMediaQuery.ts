import { useSyncExternalStore } from 'react';

/** Tells whether a media query matches, and keeps it up to date. */
export function useMediaQuery(query: string): boolean {
  const subscribe = (onChange: () => void) => {
    const mediaQuery = window.matchMedia(query);
    mediaQuery.addEventListener('change', onChange);
    return () => {
      mediaQuery.removeEventListener('change', onChange);
    };
  };

  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
