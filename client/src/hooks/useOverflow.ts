import type { RefCallback } from 'react';

import { useState } from 'react';

import { observeSizes } from 'src/utils/observeSizes';

type ScrollSizes = Pick<Element, 'clientHeight' | 'clientWidth' | 'scrollHeight' | 'scrollWidth'>;

/** Whether an element has something to scroll to. The browser rounds these sizes: 1 px is not enough to tell. */
export const hasOverflow = ({ clientHeight, clientWidth, scrollHeight, scrollWidth }: ScrollSizes): boolean =>
  scrollHeight > clientHeight + 1 || scrollWidth > clientWidth + 1;

/** Tells whether an element has something to scroll to. The ref goes to its only child. */
export function useOverflow(): [RefCallback<Element>, boolean] {
  const [isOverflowing, setIsOverflowing] = useState(false);

  const ref: RefCallback<Element> = (content) => {
    const scroller = content?.parentElement;
    if (!content || !scroller) return undefined;
    return observeSizes([content, scroller], () => {
      setIsOverflowing(hasOverflow(scroller));
    });
  };

  return [ref, isOverflowing];
}
