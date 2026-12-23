import { useState } from 'react';

type CutRef = (node: HTMLElement | null) => (() => void) | undefined;

/** Gives a ref callback for a text of a few lines, and whether its end does not fit in them. */
export function useIsCut(): [CutRef, boolean] {
  const [isCut, setIsCut] = useState(false);

  const ref: CutRef = (node) => {
    if (!node) return undefined;
    const measure = () => {
      setIsCut(node.scrollHeight > node.clientHeight);
    };
    measure(); // before the first paint: the observer tells its first size after it
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(node);
    return () => {
      resizeObserver.disconnect();
    };
  };

  return [ref, isCut];
}
