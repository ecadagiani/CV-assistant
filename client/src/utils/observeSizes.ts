/** Calls onChange when one of the elements changes its size, and once at first. Gives the function that stops it. */
export function observeSizes(elements: readonly Element[], onChange: () => void): () => void {
  const resizeObserver = new ResizeObserver(onChange);
  for (const element of elements) resizeObserver.observe(element);
  return () => {
    resizeObserver.disconnect();
  };
}
