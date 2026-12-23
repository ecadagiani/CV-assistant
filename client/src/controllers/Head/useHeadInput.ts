import { useAtomValue } from 'jotai';

import type { HeadInput, PageActivity } from 'src/head/types';

import { useColorScheme } from 'src/hooks/useColorScheme';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { connectionState } from 'src/store/connection';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';
import { MEDIA } from 'src/styles/breakpoints';
import { headPalette } from 'src/styles/headPalettes';

import type { HeadRefs } from './useHeadPlaces';

import { useHeadPlaces } from './useHeadPlaces';

/** What the page tells the head, or null until the page is measured. */
export function useHeadInput(refs: HeadRefs, isReading: boolean): HeadInput | null {
  const places = useHeadPlaces(refs);
  const connection = useAtomValue(connectionState);
  const isFaceFrozen = useAtomValue(isFaceFrozenState);
  const hasReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const isSide = useMediaQuery(MEDIA.side);
  const scheme = useColorScheme(useAtomValue(themePreferenceState));
  if (!places) return null;

  let activity: PageActivity = isReading ? 'reading' : 'idle';
  if (connection === 'failed' || connection === 'lost') activity = 'off';

  return {
    activity,
    isCalm: isFaceFrozen || hasReducedMotion,
    // above the text, the head leaves instead of stepping back
    palette: headPalette({ isDimmed: isSide && isReading, isSide, scheme }),
    places,
    speech: null,
  };
}
