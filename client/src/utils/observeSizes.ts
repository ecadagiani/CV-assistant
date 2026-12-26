/** Calls `onChange` at once, then each time an element changes size, until the function that it returns is called. */
export function observeSizes(elements: readonly Element[], onChange: () => void): () => void {
  const resizeObserver = new ResizeObserver(onChange);
  for (const element of elements) resizeObserver.observe(element);
  return () => {
    resizeObserver.disconnect();
  };
}
