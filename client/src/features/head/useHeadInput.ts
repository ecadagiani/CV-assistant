import { useAtomValue } from 'jotai';

import type { HeadInput } from 'src/headEngine/types';

import { useColorScheme } from 'src/hooks/useColorScheme';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { useReducedMotion } from 'src/hooks/useReducedMotion';
import { useLanguage } from 'src/i18n';
import { answerState, incognitoState, isChatLoaderVisibleState } from 'src/store/chat';
import { isOfflineState } from 'src/store/connection';
import { isContactFormOpenState } from 'src/store/contact';
import { currentExchangeState } from 'src/store/exchanges';
import { defaultInputValueState } from 'src/store/input';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';
import { MEDIA } from 'src/styles/breakpoints';
import { headPalette } from 'src/styles/headPalettes';

import type { PageRefs } from './usePagePlaces';

import { caretPoint, centerOf, pageActivity, speechOf } from './headInput';
import { usePagePlaces } from './usePagePlaces';

/** What the page tells the head, or null until the page is measured. */
export function useHeadInput(refs: PageRefs, isReadingPage: boolean): HeadInput | null {
  const places = usePagePlaces(refs);
  const language = useLanguage();
  const exchange = useAtomValue(currentExchangeState);
  const isAnswerWhole = useAtomValue(answerState) === 'none';
  const isContactFormOpen = useAtomValue(isContactFormOpenState);
  const isFaceFrozen = useAtomValue(isFaceFrozenState);
  const isOffline = useAtomValue(isOfflineState);
  const isReadOnly = useAtomValue(incognitoState);
  const isWaiting = useAtomValue(isChatLoaderVisibleState);
  const question = useAtomValue(defaultInputValueState).value;
  const hasReducedMotion = useReducedMotion();
  const isSide = useMediaQuery(MEDIA.side);
  const scheme = useColorScheme(useAtomValue(themePreferenceState));
  if (!places) return null;

  const { dialog, field, footer, list, slot } = places;
  const caret = field && !isContactFormOpen ? caretPoint(field, question) : centerOf(field ?? footer);

  return {
    activity: pageActivity({
      isOffline,
      isReading: isReadingPage || dialog !== null,
      isReadOnly,
      // a draft is not enough: the visitor may have left it, for a dialog for example
      isTyping: field !== null && (isContactFormOpen || question !== ''),
      isWaiting,
    }),
    isCalm: isFaceFrozen || hasReducedMotion,
    palette: headPalette({ isDimmed: isOffline, isSide, scheme }),
    places: { caret, slot, text: centerOf(dialog ?? list) },
    speech: isReadOnly ? null : speechOf(exchange, { isWhole: isAnswerWhole, language }),
  };
}
