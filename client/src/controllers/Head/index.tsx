import { lazy, Suspense } from 'react';

import ErrorBoundary from 'src/components/ErrorBoundary';

import type { PageRefs } from './usePagePlaces';

import { useCanHeadLoad } from './useCanHeadLoad';
import { useHeadInput } from './useHeadInput';

const HeadCanvas = lazy(() => import('src/components/HeadCanvas'));

type HeadProps = {
  /** Whether the visitor reads something that the head makes room for: a layout, or a text far from the last answer. */
  isReading: boolean;
} & PageRefs;

/** The head beside or above the conversation. Its code loads after the text, and the page works without it. */
function Head({ footerRef, isReading, listRef, pageRef, slotRef }: HeadProps) {
  const input = useHeadInput({ footerRef, listRef, pageRef, slotRef }, isReading);
  const canLoad = useCanHeadLoad();

  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>{canLoad && input && <HeadCanvas input={input} />}</Suspense>
    </ErrorBoundary>
  );
}

export default Head;
