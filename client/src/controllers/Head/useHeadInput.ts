import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { HeadInput } from 'src/head/types';

import { INPUT_TYPE } from 'src/constants';
import { useColorScheme } from 'src/hooks/useColorScheme';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { answerState, incognitoState, isChatLoaderVisibleState } from 'src/store/chat';
import { isOfflineState } from 'src/store/connection';
import { currentExchangeState } from 'src/store/exchanges';
import { defaultInputValueState, inputTypeState } from 'src/store/input';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';
import { MEDIA } from 'src/styles/breakpoints';
import { headPalette } from 'src/styles/headPalettes';

import type { PageRefs } from './usePagePlaces';

import { caretPoint, centerOf, pageActivity, speechOf } from './headInput';
import { usePagePlaces } from './usePagePlaces';

/** What the page tells the head, or null until the page is measured. */
export function useHeadInput(refs: PageRefs, isReadingPage: boolean): HeadInput | null {
  const places = usePagePlaces(refs);
  const { i18n } = useTranslation();
  const exchange = useAtomValue(currentExchangeState);
  const isAnswerWhole = useAtomValue(answerState) === 'none';
  const isContactOpen = useAtomValue(inputTypeState).type === INPUT_TYPE.CONTACT_SIMPLE;
  const isFaceFrozen = useAtomValue(isFaceFrozenState);
  const isOffline = useAtomValue(isOfflineState);
  const isReadOnly = useAtomValue(incognitoState);
  const isWaiting = useAtomValue(isChatLoaderVisibleState);
  const question = useAtomValue(defaultInputValueState).value;
  const hasReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const isSide = useMediaQuery(MEDIA.side);
  const scheme = useColorScheme(useAtomValue(themePreferenceState));
  if (!places) return null;

  const { dialog, field, footer, list, slot } = places;
  const isReading = isReadingPage || dialog !== null;
  const caret = field && !isContactOpen ? caretPoint(field, question) : centerOf(field ?? footer);

  return {
    activity: pageActivity({
      isOffline,
      isReading,
      isReadOnly,
      // a draft is not enough: the visitor may have left it, for a dialog for example
      isTyping: field !== null && (isContactOpen || question !== ''),
      isWaiting,
    }),
    isCalm: isFaceFrozen || hasReducedMotion,
    // above the text, the head leaves a visitor who reads instead of stepping back
    palette: headPalette({ isDimmed: isOffline || (isSide && isReading), isSide, scheme }),
    places: { caret, slot, text: centerOf(dialog ?? list) },
    speech: isReadOnly ? null : speechOf(exchange, { isWhole: isAnswerWhole, language: i18n.language }),
  };
}
