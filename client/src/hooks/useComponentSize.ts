import { useState } from 'react';

type MeasureRef = (node: Element | null) => (() => void) | undefined;

/** Gives a ref callback for an element, and the height of that element, kept up to date until it unmounts. */
export function useComponentHeight(): [MeasureRef, number] {
  const [height, setHeight] = useState(0);

  const ref: MeasureRef = (node) => {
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

/**
 * Gives a ref callback for the only child of an element that scrolls, and whether this child is higher than it: whether
 * there is something to scroll to.
 */
export function useOverflow(): [MeasureRef, boolean] {
  const [isOverflowing, setIsOverflowing] = useState(false);

  const ref: MeasureRef = (content) => {
    const scroller = content?.parentElement;
    if (!content || !scroller) return undefined;
    const resizeObserver = new ResizeObserver(() => {
      // the browser rounds the two heights
      setIsOverflowing(scroller.scrollHeight > scroller.clientHeight + 1);
    });
    resizeObserver.observe(content);
    resizeObserver.observe(scroller);
    return () => {
      resizeObserver.disconnect();
    };
  };

  return [ref, isOverflowing];
}
