import { useLayoutEffect, useRef } from 'react';

const FLIP_DURATION = 300; // ms

type Place = { left: number; top: number };

/**
 * Slides the children of a list to their new place when their order changes, instead of letting them jump
 * (FLIP: first, last, invert, play). Put the returned ref on the list, and `data-flip-id` on each child to slide.
 *
 * @param flipKey - Changes when the order of the children changes.
 */
export function useFlip<List extends HTMLElement>(flipKey: string) {
  const listRef = useRef<List>(null);
  const places = useRef(new Map<string, Place>());
  const listWidth = useRef(0);
  const slides = useRef(new Map<string, Animation>());

  useLayoutEffect(
    function slideToNewPlaces() {
      const list = listRef.current;
      if (!list) return;
      // relative to the list: a scroll between two orders moves the list and its children alike
      const origin = list.getBoundingClientRect();
      // the old places are those of another layout once the list was resized, or scaled by the opening of a modal
      const isSameLayout = origin.width === listWidth.current;
      listWidth.current = origin.width;
      const nextPlaces = new Map<string, Place>();

      for (const child of list.querySelectorAll<HTMLElement>('[data-flip-id]')) {
        const id = child.dataset['flipId'] ?? '';
        // where the child is on screen: away from its place while its last slide still runs
        const shown = child.getBoundingClientRect();
        slides.current.get(id)?.cancel();
        const rect = child.getBoundingClientRect();
        const place = { left: rect.left - origin.left, top: rect.top - origin.top };
        nextPlaces.set(id, place);

        const previous = places.current.get(id);
        // from where the child was on screen before this order, to its new place
        const x = previous ? previous.left + (shown.left - rect.left) - place.left : 0;
        const y = previous ? previous.top + (shown.top - rect.top) - place.top : 0;
        const isMoving = x !== 0 || y !== 0;
        if (isMoving && isSameLayout && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          slides.current.set(
            id,
            child.animate([{ transform: `translate(${x.toString()}px, ${y.toString()}px)` }, { transform: 'none' }], {
              duration: FLIP_DURATION,
              easing: 'ease-out',
            }),
          );
        }
      }
      places.current = nextPlaces;
    },
    [flipKey],
  );

  return listRef;
}
