import { useEffect } from 'react';

/** Shorter than this share of the tallest page seen at the same width, the page has a keyboard under it. */
const KEYBOARD_RATIO = 0.75;
/** What the browser can cover without a keyboard: a bar, or what some iOS 26 versions keep once theirs is closed. */
const COVERED_TOLERANCE = 120; // px
const NO_KEYBOARD_INPUTS = new Set(['button', 'checkbox', 'file', 'image', 'radio', 'range', 'reset', 'submit']);

function opensKeyboard(element: Element | null): boolean {
  if (element instanceof HTMLInputElement) return !NO_KEYBOARD_INPUTS.has(element.type);
  return element instanceof HTMLTextAreaElement;
}

/**
 * Sets data-keyboard on the root element while the keyboard of a touch screen is open: the styles read it.
 * Sets --app-height and --app-top on the browsers that only shrink the visual viewport, while the keyboard covers the
 * page and the page is not zoomed. The others shrink the page, `interactive-widget` in index.html asks for it: nothing
 * is covered then, and nothing is corrected twice.
 */
export function useVisibleViewport(): void {
  useEffect(function followVisibleViewport() {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;
    const tallest = { height: 0, width: 0 };

    const update = () => {
      const isZoomed = viewport.scale > 1.01;
      const visibleHeight = viewport.height * viewport.scale;
      const width = root.clientWidth;
      if (width !== tallest.width) Object.assign(tallest, { height: 0, width });
      tallest.height = Math.max(tallest.height, visibleHeight, window.innerHeight);

      const isKeyboardOpen =
        opensKeyboard(document.activeElement) &&
        window.matchMedia('(pointer: coarse)').matches &&
        visibleHeight < KEYBOARD_RATIO * tallest.height;
      root.toggleAttribute('data-keyboard', isKeyboardOpen);

      if (!isZoomed && window.innerHeight - visibleHeight > COVERED_TOLERANCE) {
        root.style.setProperty('--app-height', `${String(visibleHeight)}px`);
        root.style.setProperty('--app-top', `${String(viewport.offsetTop)}px`);
      } else {
        root.style.removeProperty('--app-height');
        root.style.removeProperty('--app-top');
      }
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    viewport.addEventListener('resize', update, { signal });
    viewport.addEventListener('scroll', update, { signal });
    document.addEventListener('focusin', update, { signal });
    document.addEventListener('focusout', update, { signal });
    update();
    return () => {
      listeners.abort();
    };
  }, []);
}
