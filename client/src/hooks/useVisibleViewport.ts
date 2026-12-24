import { useEffect } from 'react';

import { isScreenKeyboardOpen } from 'src/utils/keyboard';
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
 * Only a field that has the focus makes the page shorter: on a phone that turns right after its keyboard closed, the
 * last height that Safari 27.3 gives is the one above a keyboard.
 * index.html does not ask for `interactive-widget=resizes-content`: Safari 27.3 takes the height of its bars off twice.
 */
export function useVisibleViewport(): void {
  useEffect(function followVisibleViewport() {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;
    const tallest = { height: 0, width: 0 };

    const isWriting = () => opensKeyboard(document.activeElement);
    const visibleHeight = () => viewport.height * viewport.scale;

    const updateStates = () => {
      const { clientHeight: pageHeight, clientWidth: width } = root;
      if (width !== tallest.width) Object.assign(tallest, { height: 0, width });
      tallest.height = Math.max(tallest.height, pageHeight);

      const isKeyboardOpen =
        isWriting() &&
        window.matchMedia('(pointer: coarse)').matches &&
        visibleHeight() < KEYBOARD_RATIO * tallest.height;
      root.toggleAttribute('data-keyboard', isKeyboardOpen);
      root.toggleAttribute('data-zoomed', isPageZoomed());
    };

    const fitPage = () => {
      if (isWriting() && !isPageZoomed() && root.clientHeight - visibleHeight() > COVERED_TOLERANCE) {
        root.style.setProperty('--app-height', `${String(visibleHeight())}px`);
        root.style.setProperty('--app-top', `${String(viewport.offsetTop)}px`);
      } else {
        root.style.removeProperty('--app-height');
        root.style.removeProperty('--app-top');
      }
    };

    const update = () => {
      updateStates();
      fitPage();
    };

    /**
     * A phone that turns: Safari resizes the visual viewport up to half a second after the window. Until then, it gives the
     * height of the former side: enough to give a shorter page its height back, not to say that a keyboard covers the page.
     */
    const onWindowResize = () => {
      if (root.style.getPropertyValue('--app-height')) update();
    };

    /** The browser shows the field that opens the keyboard before the page gets shorter, which can cover it again. */
    const onResize = () => {
      update();
      if (isScreenKeyboardOpen()) document.activeElement?.scrollIntoView({ block: 'nearest' });
    };

    /**
     * A press on a button takes the focus from the field before the click: the page stays as it is until the press is over,
     * or the button would leave the finger. It then keeps its height until the keyboard closes.
     * A tap gives these events of a mouse all at once, when the finger leaves the screen: a finger that slides away gives
     * none, and takes no focus.
     */
    let isPressed = false;
    const onFocusChange = () => {
      if (isPressed) return;
      updateStates();
      if (isWriting()) fitPage();
    };
    const onMouseDown = () => {
      isPressed = true;
    };
    const onMouseUp = () => {
      isPressed = false;
      onFocusChange();
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    viewport.addEventListener('resize', onResize, { signal });
    viewport.addEventListener('scroll', update, { signal });
    window.addEventListener('resize', onWindowResize, { signal });
    document.addEventListener('focusin', onFocusChange, { signal });
    document.addEventListener('focusout', onFocusChange, { signal });
    document.addEventListener('mousedown', onMouseDown, { signal });
    document.addEventListener('mouseup', onMouseUp, { signal });
    update();
    return () => {
      listeners.abort();
    };
  }, []);
}
