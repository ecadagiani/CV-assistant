import type { RefCallback } from 'react';

import { useState } from 'react';

import { observeSizes } from 'src/utils/observeSizes';

/** Gives a ref callback for a text of a few lines, and whether its end does not fit in them. */
export function useIsCut(): [RefCallback<Element>, boolean] {
  const [isCut, setIsCut] = useState(false);

  const ref: RefCallback<Element> = (node) => {
    if (!node) return undefined;
    const measure = () => {
      setIsCut(node.scrollHeight > node.clientHeight);
    };
    measure(); // before the first paint: the observer tells its first size after it
    return observeSizes([node], measure);
  };

  return [ref, isCut];
}
