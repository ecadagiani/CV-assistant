import type { Rect, Slot } from 'src/headEngine/types';

import type { TextField } from './caret';

type PageParts = {
  footer: Element;
  list: Element;
  /** The page itself, which the canvas of the head covers. */
  page: Element;
  /** The place that the layout gives to the head. */
  slot: Element;
};

/** Where the head stands and what it can look at, from the top left corner of the page. */
export type PagePlaces = {
  /** The dialog that is open over the page, and over the other dialogs. */
  dialog: null | Rect;
  /** The text field of the footer that has the focus. */
  field: null | TextField;
  footer: Rect;
  list: Rect;
  /** Null where the layout gives the head no place. */
  slot: null | Slot;
};

function rectIn(page: Element, element: Element): Rect {
  const origin = page.getBoundingClientRect();
  const { height, width, x, y } = element.getBoundingClientRect();
  return { height, width, x: x - origin.x, y: y - origin.y };
}

/** Null for an element that is not there, or not displayed. */
function shownRectIn(page: Element, element: Element | null | undefined): null | Rect {
  const rect = element && rectIn(page, element);
  return rect && rect.height > 0 && rect.width > 0 ? rect : null;
}

/** Without the padding on its sides: its lines end there. */
function fieldIn(page: Element, element: Element | null): null | TextField {
  const rect = shownRectIn(page, element);
  if (!element || !rect) return null;
  const { fontSize, paddingLeft, paddingRight } = getComputedStyle(element);
  const left = Number.parseFloat(paddingLeft);
  const width = rect.width - left - Number.parseFloat(paddingRight);
  return { ...rect, fontSize: Number.parseFloat(fontSize), width, x: rect.x + left };
}

export function measurePage({ footer, list, page, slot }: PageParts): PagePlaces {
  // a dialog that opens in the body goes to its end, after the page and the dialogs that it covers
  const topDialog = [...document.querySelectorAll('dialog[open]')].at(-1);
  const slotRect = shownRectIn(page, slot);
  return {
    dialog: shownRectIn(page, topDialog),
    field: fieldIn(page, footer.querySelector('input:focus, textarea:focus')),
    footer: rectIn(page, footer),
    list: rectIn(page, list),
    // the engine compares it with the clientWidth of its canvas, which is rounded
    slot: slotRect && { ...slotRect, canvasWidth: page.clientWidth },
  };
}
