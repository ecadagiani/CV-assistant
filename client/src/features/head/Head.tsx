import { lazy, Suspense } from 'react';

import ErrorBoundary from 'src/ui/ErrorBoundary';

import type { PageRefs } from './usePagePlaces';

import { useCanHeadLoad } from './useCanHeadLoad';
import { useHeadInput } from './useHeadInput';
import { usePagePlaces } from './usePagePlaces';

const HeadCanvas = lazy(() => import('./HeadCanvas'));

type HeadProps = {
  /**
   * Whether the visitor reads something that the head makes room for: an answer that needs the whole height of the page
   * (an event card, the skills, the timeline), or a text far above the last answer.
   */
  isReading: boolean;
} & PageRefs;

/** The head beside or above the conversation. Its code loads after the text, and the page works without it. */
function Head({ footerRef, isReading, listRef, pageRef, slotRef }: HeadProps) {
  const places = usePagePlaces({ footerRef, listRef, pageRef, slotRef });
  const input = useHeadInput(places, isReading);
  const canLoad = useCanHeadLoad();

  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>{canLoad && input && <HeadCanvas input={input} />}</Suspense>
    </ErrorBoundary>
  );
}

export default Head;
