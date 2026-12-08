import type { RefObject } from 'react';

/**
 * Custom hook to wait for the end of scrolling on a specified element.
 *
 * @param elementRef - The reference to the scrollable element, mounted when the callback is called.
 * @param delay - The delay between scroll checks in milliseconds.
 * @param maxDelay - The maximum delay to wait for scroll end in milliseconds.
 * @returns A function whose promise resolves when scrolling has ended or the maximum delay is reached.
 */
const useWaitForScrollEnd = (
  elementRef: RefObject<HTMLElement | null>,
  delay = 100,
  maxDelay = 5000,
): (() => Promise<void>) => {
  // no hook call inside: without this directive React Compiler skips this hook, and the returned function changes
  // on every render, which reruns the effects that depend on it
  'use memo';
  return () =>
    new Promise<void>((resolve) => {
      const element = elementRef.current;
      if (!element) throw new TypeError('The scrollable element is not mounted');
      let lastScrollTop = element.scrollTop;
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      let elapsedTime = 0;

      const checkScroll = () => {
        const currentScrollTop = element.scrollTop;
        // Check if the scroll position has changed
        if (currentScrollTop !== lastScrollTop) {
          lastScrollTop = currentScrollTop;
          clearTimeout(timeoutId); // clear the previous timeout
          timeoutId = setTimeout(() => {
            // set a new timeout, to debounce the scroll event
            elapsedTime += delay; // increment the elapsed time
            if (elapsedTime >= maxDelay) {
              // if the maximum delay is reached, resolve the promise
              resolve();
            } else {
              requestAnimationFrame(checkScroll); // otherwise, check the scroll position again
            }
          }, delay);
        } else {
          // if the scroll position has not changed, resolve the promise
          resolve();
        }
      };

      requestAnimationFrame(checkScroll);
    });
};

export default useWaitForScrollEnd;
