/**
 * Waits for the end of the scrolling of an element.
 *
 * @param element - The scrollable element.
 * @param delay - The delay between scroll checks in milliseconds.
 * @param maxDelay - The maximum delay to wait for scroll end in milliseconds.
 * @returns A promise that resolves when scrolling has ended or the maximum delay is reached.
 */
function waitForScrollEnd(element: HTMLElement, delay = 100, maxDelay = 5000): Promise<void> {
  return new Promise<void>((resolve) => {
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
}

export default waitForScrollEnd;
