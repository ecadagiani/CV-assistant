import { useState } from 'react';

type HeightRef = (node: Element | null) => (() => void) | undefined;

/** Gives a ref callback for an element, and the height of that element, kept up to date until it unmounts. */
export function useComponentHeight(): [HeightRef, number] {
  const [height, setHeight] = useState(0);

  const ref: HeightRef = (node) => {
    if (!node) return undefined;
    const resizeObserver = new ResizeObserver(() => {
      setHeight(node.getBoundingClientRect().height);
    });
    resizeObserver.observe(node);
    return () => {
      resizeObserver.disconnect();
    };
  };

  return [ref, height];
}
