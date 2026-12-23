import type { RefCallback } from 'react';

import { useState } from 'react';

import { observeSizes } from 'src/utils/observeSizes';

/**
 * Gives a ref callback for the only child of an element that scrolls, and whether this child is higher or wider than it:
 * whether there is something to scroll to.
 */
export function useOverflow(): [RefCallback<Element>, boolean] {
  const [isOverflowing, setIsOverflowing] = useState(false);

  const ref: RefCallback<Element> = (content) => {
    const scroller = content?.parentElement;
    if (!content || !scroller) return undefined;
    return observeSizes([content, scroller], () => {
      // the browser rounds these sizes
      setIsOverflowing(
        scroller.scrollHeight > scroller.clientHeight + 1 || scroller.scrollWidth > scroller.clientWidth + 1,
      );
    });
  };

  return [ref, isOverflowing];
}
