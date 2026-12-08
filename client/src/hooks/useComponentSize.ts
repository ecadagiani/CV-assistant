import { useState } from 'react';

type Dimension = 'height' | 'width';

type SizeRef = (node: Element | null) => (() => void) | undefined;

/** Gives a ref callback for an element, and the size of that element, kept up to date until it unmounts. */
function useComponentDimension(dimension: Dimension): [SizeRef, number] {
  const [size, setSize] = useState(0);

  const ref: SizeRef = (node) => {
    if (!node) return undefined;
    const resizeObserver = new ResizeObserver(() => {
      setSize(node.getBoundingClientRect()[dimension]);
    });
    resizeObserver.observe(node);
    return () => {
      resizeObserver.disconnect();
    };
  };

  return [ref, size];
}

export function useComponentHeight() {
  return useComponentDimension('height');
}

export function useComponentWidth() {
  return useComponentDimension('width');
}
