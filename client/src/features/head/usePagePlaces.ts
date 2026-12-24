import type { RefObject } from 'react';

import { useEffect, useState } from 'react';

import { observeSizes } from 'src/utils/observeSizes';

import type { PagePlaces } from './measurePage';

import { measurePage } from './measurePage';

type ElementRef = RefObject<HTMLElement | null>;

export type PageRefs = {
  footerRef: ElementRef;
  listRef: ElementRef;
  /** The page, which the canvas of the head covers. */
  pageRef: ElementRef;
  /** The place that the layout gives to the head. */
  slotRef: ElementRef;
};

/** Measures the page, again when one of its parts changes. Null until the first time. */
export function usePagePlaces({ footerRef, listRef, pageRef, slotRef }: PageRefs): null | PagePlaces {
  const [places, setPlaces] = useState<null | PagePlaces>(null);

  // not a layout effect: the head comes first in the page, and React attaches the refs of what follows after it
  useEffect(
    function followPlaces() {
      const footer = footerRef.current;
      const list = listRef.current;
      const page = pageRef.current;
      const slot = slotRef.current;
      if (!footer || !list || !page || !slot) return undefined;

      const measure = () => {
        setPlaces(measurePage({ footer, list, page, slot }));
      };
      const stopObserving = observeSizes([footer, list, page, slot], measure);
      // not the toggle event of the dialogs: Safari has it from its version 26 only
      const dialogObserver = new MutationObserver(measure);
      dialogObserver.observe(document.body, { attributeFilter: ['open'], subtree: true });
      footer.addEventListener('focusin', measure);
      footer.addEventListener('focusout', measure);
      return function stopFollowingPlaces() {
        stopObserving();
        dialogObserver.disconnect();
        footer.removeEventListener('focusin', measure);
        footer.removeEventListener('focusout', measure);
      };
    },
    [footerRef, listRef, pageRef, slotRef],
  );

  return places;
}
