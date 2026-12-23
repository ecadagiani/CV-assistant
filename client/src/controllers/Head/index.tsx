import { lazy, Suspense } from 'react';

import ErrorBoundary from 'src/components/ErrorBoundary';

import type { HeadRefs } from './useHeadPlaces';

import { useHeadInput } from './useHeadInput';

const HeadCanvas = lazy(() => import('src/components/HeadCanvas'));

type HeadProps = {
  /** Whether the visitor reads something that the head makes room for: a layout, or a text far from the last answer. */
  isReading: boolean;
} & HeadRefs;

/** The head beside or above the conversation. Its code loads after the text, and the page works without it. */
function Head({ footerRef, isReading, listRef, pageRef, slotRef }: HeadProps) {
  const input = useHeadInput({ footerRef, listRef, pageRef, slotRef }, isReading);

  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>{input && <HeadCanvas input={input} />}</Suspense>
    </ErrorBoundary>
  );
}

export default Head;
