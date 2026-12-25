/** Safari has the scrollend event since version 26.2. Before that, a scroll has ended once it stays still this long. */
const STILL_TIME = 100; // ms

export function listenToScrollEnd(element: HTMLElement, onEnd: () => void, signal: AbortSignal): void {
  if ('onscrollend' in window) {
    element.addEventListener('scrollend', onEnd, { signal });
    return;
  }

  let timer: number | undefined;
  const waitForStillness = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(onEnd, STILL_TIME);
  };
  element.addEventListener('scroll', waitForStillness, { passive: true, signal });
  signal.addEventListener('abort', () => {
    window.clearTimeout(timer);
  });
}
