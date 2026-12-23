import { useEffect } from 'react';

import { isPageZoomed } from 'src/utils/pageZoom';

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
 * Sets data-keyboard on the root element while the keyboard of a touch screen is open, and data-zoomed while the visitor
 * zooms the page: the styles read them.
 * Sets --app-height and --app-top while the keyboard covers the page and the page is not zoomed. The root element keeps
 * the height of the page then, unlike window.innerHeight, which Safari shrinks with the visual viewport. Where the whole
 * window gets shorter, nothing is covered: only its tallest height tells that a keyboard is open.
 * index.html does not ask for `interactive-widget=resizes-content`: Safari 27.3 takes the height of its bars off twice.
 */
export function useVisibleViewport(): void {
  useEffect(function followVisibleViewport() {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;
    const tallest = { height: 0, width: 0 };

    const update = () => {
      const isZoomed = isPageZoomed();
      const visibleHeight = viewport.height * viewport.scale;
      const { clientHeight: pageHeight, clientWidth: width } = root;
      if (width !== tallest.width) Object.assign(tallest, { height: 0, width });
      tallest.height = Math.max(tallest.height, pageHeight);

      const isKeyboardOpen =
        opensKeyboard(document.activeElement) &&
        window.matchMedia('(pointer: coarse)').matches &&
        visibleHeight < KEYBOARD_RATIO * tallest.height;
      root.toggleAttribute('data-keyboard', isKeyboardOpen);
      root.toggleAttribute('data-zoomed', isZoomed);

      if (!isZoomed && pageHeight - visibleHeight > COVERED_TOLERANCE) {
        root.style.setProperty('--app-height', `${String(visibleHeight)}px`);
        root.style.setProperty('--app-top', `${String(viewport.offsetTop)}px`);
      } else {
        root.style.removeProperty('--app-height');
        root.style.removeProperty('--app-top');
      }
    };

    /** The browser shows the field that opens the keyboard before the page gets shorter, which can cover it again. */
    const onResize = () => {
      update();
      if (root.hasAttribute('data-keyboard')) document.activeElement?.scrollIntoView({ block: 'nearest' });
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    viewport.addEventListener('resize', onResize, { signal });
    viewport.addEventListener('scroll', update, { signal });
    document.addEventListener('focusin', update, { signal });
    document.addEventListener('focusout', update, { signal });
    update();
    return () => {
      listeners.abort();
    };
  }, []);
}
