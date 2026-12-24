import type { RefObject } from 'react';

import { useEffect, useState } from 'react';

import type { Rect, Slot } from 'src/headEngine/types';

import { observeSizes } from 'src/utils/observeSizes';

import type { TextField } from './headInput';

type ElementRef = RefObject<HTMLElement | null>;

export type PageRefs = {
  footerRef: ElementRef;
  listRef: ElementRef;
  /** The page, which the canvas of the head covers. */
  pageRef: ElementRef;
  /** The place that the layout gives to the head. */
  slotRef: ElementRef;
};

/** Where the head stands and what it can look at, from the top left corner of the page. */
type PagePlaces = {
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

/** A dialog that opens in the body goes to its end, after the page and the dialogs that it covers. */
const topDialog = () => [...document.querySelectorAll('dialog[open]')].at(-1);

/** Null for an element that is not there, or not displayed. */
function shownRectIn(page: Element, element: Element | null | undefined): null | Rect {
  const rect = element && rectIn(page, element);
  return rect && rect.height > 0 && rect.width > 0 ? rect : null;
}

function slotIn(page: Element, element: Element): null | Slot {
  const rect = shownRectIn(page, element);
  // rounded, as the engine reads the width of its canvas
  return rect && { ...rect, canvasWidth: page.clientWidth };
}

/** A field without the padding on its sides, where its lines end. */
function fieldIn(page: Element, element: Element | null): null | TextField {
  const rect = shownRectIn(page, element);
  if (!element || !rect) return null;
  const { fontSize, paddingLeft, paddingRight } = getComputedStyle(element);
  const left = Number.parseFloat(paddingLeft);
  const width = rect.width - left - Number.parseFloat(paddingRight);
  return { ...rect, fontSize: Number.parseFloat(fontSize), width, x: rect.x + left };
}

/** Measures the page for the head, again when one of its parts changes, and null until the first time. */
export function usePagePlaces({ footerRef, listRef, pageRef, slotRef }: PageRefs): null | PagePlaces {
  const [places, setPlaces] = useState<null | PagePlaces>(null);

  // not a layout effect: the head comes first in the page, and React attaches the refs of what follows after it
  useEffect(
    function followPlaces() {
      const footer = footerRef.current;
      const list = listRef.current;
      const page = pageRef.current;
      const slot = slotRef.current;
      if (!footer || !list || !page || !slot) return undefined;

      const measure = () => {
        setPlaces({
          dialog: shownRectIn(page, topDialog()),
          field: fieldIn(page, footer.querySelector('input:focus, textarea:focus')),
          footer: rectIn(page, footer),
          list: rectIn(page, list),
          slot: slotIn(page, slot),
        });
      };
      const stopObserving = observeSizes([footer, list, page, slot], measure);
      // not the toggle event of the dialogs: Safari has it from its version 26 only
      const dialogObserver = new MutationObserver(measure);
      dialogObserver.observe(document.body, { attributeFilter: ['open'], subtree: true });
      footer.addEventListener('focusin', measure);
      footer.addEventListener('focusout', measure);
      return function stopFollowingPlaces() {
        stopObserving();
        dialogObserver.disconnect();
        footer.removeEventListener('focusin', measure);
        footer.removeEventListener('focusout', measure);
      };
    },
    [footerRef, listRef, pageRef, slotRef],
  );

  return places;
}
