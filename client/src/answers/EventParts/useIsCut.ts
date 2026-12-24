import type { RefCallback } from 'react';

import { useState } from 'react';

import { hasOverflow } from 'src/hooks/useOverflow';
import { observeSizes } from 'src/utils/observeSizes';

/** A ref for a text of a few lines, and whether its end does not fit in them: known before the first paint. */
export function useIsCut(): [RefCallback<Element>, boolean] {
  const [isCut, setIsCut] = useState(false);

  const ref: RefCallback<Element> = (node) => {
    if (!node) return undefined;
    const measure = () => {
      setIsCut(hasOverflow(node));
    };
    measure();
    return observeSizes([node], measure);
  };

  return [ref, isCut];
}
