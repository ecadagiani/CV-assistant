import type { RefObject } from 'react';

import { useEffect, useState } from 'react';

import type { HeadPlaces, Point, Rect } from 'src/head/types';

type ElementRef = RefObject<HTMLElement | null>;

export type HeadRefs = {
  footerRef: ElementRef;
  listRef: ElementRef;
  /** The page, which the canvas of the head covers. */
  pageRef: ElementRef;
  /** The room that the layout gives to the head. */
  slotRef: ElementRef;
};

const centerOf = ({ height, width, x, y }: Rect): Point => ({ x: x + width / 2, y: y + height / 2 });

const isSamePlaces = (one: HeadPlaces | null, other: HeadPlaces): boolean =>
  JSON.stringify(one) === JSON.stringify(other);

/** Where the head stands and what it can look at, measured again when one of these elements changes its size. */
export function useHeadPlaces({ footerRef, listRef, pageRef, slotRef }: HeadRefs): HeadPlaces | null {
  const [places, setPlaces] = useState<HeadPlaces | null>(null);

  // not a layout effect: the head comes first in the page, and React attaches the refs of what follows after it
  useEffect(
    function followPlaces() {
      const footer = footerRef.current;
      const list = listRef.current;
      const page = pageRef.current;
      const slot = slotRef.current;
      if (!footer || !list || !page || !slot) return undefined;

      const rectOf = (element: HTMLElement): Rect => {
        const { left, top } = page.getBoundingClientRect();
        const { height, width, x, y } = element.getBoundingClientRect();
        return { height, width, x: x - left, y: y - top };
      };
      const observer = new ResizeObserver(() => {
        const slotRect = rectOf(slot);
        const next: HeadPlaces = {
          caret: centerOf(rectOf(footer)),
          slot: slotRect.height > 0 && slotRect.width > 0 ? slotRect : null,
          text: centerOf(rectOf(list)),
        };
        setPlaces((previous) => (isSamePlaces(previous, next) ? previous : next));
      });
      for (const element of [footer, list, page, slot]) observer.observe(element);
      return () => {
        observer.disconnect();
      };
    },
    [footerRef, listRef, pageRef, slotRef],
  );

  return places;
}
