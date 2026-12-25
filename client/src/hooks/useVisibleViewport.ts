import { useEffect } from 'react';

import { isScreenKeyboardOpen } from 'src/utils/keyboard';
import { isPageZoomed } from 'src/utils/pageZoom';

import { getVisiblePart, isKeyboardOpen, keepTallest } from './visibleViewport';

const NO_KEYBOARD_INPUTS = new Set(['button', 'checkbox', 'file', 'image', 'radio', 'range', 'reset', 'submit']);

function opensKeyboard(element: Element | null): boolean {
  if (element instanceof HTMLInputElement) return !NO_KEYBOARD_INPUTS.has(element.type);
  return element instanceof HTMLTextAreaElement;
}

/**
 * Tells the styles what the keyboard of a touch screen does to the page, on the root element: `data-keyboard` while it
 * is open, `--app-height` and `--app-top` while it covers the page, and `data-zoomed` while the visitor zooms.
 *
 * index.html does not ask for `interactive-widget=resizes-content`: Safari 27.3 would subtract its bars twice.
 */
export function useVisibleViewport(): void {
  useEffect(function followVisibleViewport() {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;
    let tallestPage = { height: 0, width: 0 };
    let isPressed = false;

    const readPage = () => ({
      isTouchScreen: window.matchMedia('(pointer: coarse)').matches,
      isWriting: opensKeyboard(document.activeElement),
      isZoomed: isPageZoomed(),
      offsetTop: viewport.offsetTop,
      // not window.innerHeight, which Safari shrinks with the visual viewport
      pageHeight: root.clientHeight,
      visibleHeight: viewport.height * viewport.scale,
    });

    const markKeyboard = () => {
      tallestPage = keepTallest(tallestPage, { height: root.clientHeight, width: root.clientWidth });
      root.toggleAttribute('data-keyboard', isKeyboardOpen({ ...readPage(), tallestHeight: tallestPage.height }));
      root.toggleAttribute('data-zoomed', isPageZoomed());
    };

    const fitPage = () => {
      const visiblePart = getVisiblePart(readPage());
      if (visiblePart) {
        root.style.setProperty('--app-height', `${String(visiblePart.height)}px`);
        root.style.setProperty('--app-top', `${String(visiblePart.top)}px`);
      } else {
        root.style.removeProperty('--app-height');
        root.style.removeProperty('--app-top');
      }
    };

    const update = () => {
      markKeyboard();
      fitPage();
    };

    const updateAndShowField = () => {
      update();
      // the browser scrolled to the field before the page got shorter, which can hide it again
      if (isScreenKeyboardOpen()) document.activeElement?.scrollIntoView({ block: 'nearest' });
    };

    /**
     * Safari resizes the visual viewport up to half a second after a phone turns. A page that the keyboard has
     * shortened cannot wait that long.
     */
    const giveHeightBack = () => {
      if (root.style.getPropertyValue('--app-height')) update();
    };

    /** When the field loses the focus, the page keeps its height until the keyboard closes. */
    const followFocus = () => {
      if (isPressed) return;
      markKeyboard();
      if (readPage().isWriting) fitPage();
    };

    /** A press takes the focus from the field before the click: if the page moved then, the button would slip away. */
    const holdPage = () => {
      isPressed = true;
    };
    const releasePage = () => {
      isPressed = false;
      followFocus();
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    viewport.addEventListener('resize', updateAndShowField, { signal });
    viewport.addEventListener('scroll', update, { signal });
    window.addEventListener('resize', giveHeightBack, { signal });
    document.addEventListener('focusin', followFocus, { signal });
    document.addEventListener('focusout', followFocus, { signal });
    // the mouse events of a tap all come when the finger lifts: a finger that slides away sends none
    document.addEventListener('mousedown', holdPage, { signal });
    document.addEventListener('mouseup', releasePage, { signal });
    update();
    return () => {
      listeners.abort();
    };
  }, []);
}
