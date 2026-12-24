import { useAtomValue } from 'jotai';

import type { HeadInput, Point, Rect } from 'src/headEngine/types';

import { useColorScheme } from 'src/hooks/useColorScheme';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { useReducedMotion } from 'src/hooks/useReducedMotion';
import { useLanguage } from 'src/i18n';
import { answerState, isWaitingVisibleState } from 'src/store/answer';
import { isOfflineState } from 'src/store/connection';
import { isContactFormOpenState } from 'src/store/contact';
import { currentExchangeState } from 'src/store/exchanges';
import { questionValueState } from 'src/store/input';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';
import { isReadOnlyState } from 'src/store/urlFlags';
import { MEDIA } from 'src/styles/breakpoints';
import { headPalette } from 'src/styles/headPalettes';

import type { PagePlaces } from './measurePage';

import { caretPoint } from './caret';
import { pageActivity } from './pageActivity';
import { speechOf } from './speech';

const centerOf = ({ height, width, x, y }: Rect): Point => ({ x: x + width / 2, y: y + height / 2 });

/** What the page tells the head, or null until the page is measured. */
export function useHeadInput(places: null | PagePlaces, isReadingPage: boolean): HeadInput | null {
  const language = useLanguage();
  const exchange = useAtomValue(currentExchangeState);
  const isAnswerWhole = useAtomValue(answerState) === 'none';
  const isContactFormOpen = useAtomValue(isContactFormOpenState);
  const isFaceFrozen = useAtomValue(isFaceFrozenState);
  const isOffline = useAtomValue(isOfflineState);
  const isReadOnly = useAtomValue(isReadOnlyState);
  const isWaiting = useAtomValue(isWaitingVisibleState);
  const question = useAtomValue(questionValueState).value;
  const hasReducedMotion = useReducedMotion();
  const isSide = useMediaQuery(MEDIA.side);
  const scheme = useColorScheme(useAtomValue(themePreferenceState));
  if (!places) return null;

  const { dialog, field, footer, list, slot } = places;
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
    places: {
      caret: field && !isContactFormOpen ? caretPoint(field, question) : centerOf(field ?? footer),
      slot,
      text: centerOf(dialog ?? list),
    },
    speech: isReadOnly ? null : speechOf(exchange, { isWhole: isAnswerWhole, language }),
  };
}
