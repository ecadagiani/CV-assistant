import { useCallback, useState } from 'react';

type Dimension = 'height' | 'width';

/** Gives a ref callback for an element, and the size of that element, kept up to date. */
function useComponentDimension(dimension: Dimension): [(node: Element | null) => void, number] {
  const [size, setSize] = useState(0);

  const ref = useCallback(
    (node: Element | null) => {
      if (!node) return;
      const resizeObserver = new ResizeObserver(() => {
        setSize(node.getBoundingClientRect()[dimension]);
      });
      resizeObserver.observe(node);
    },
    [dimension],
  );

  return [ref, size];
}

export function useComponentHeight() {
  return useComponentDimension('height');
}

export function useComponentWidth() {
  return useComponentDimension('width');
}
