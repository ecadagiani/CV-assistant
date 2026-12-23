import type { MouseEvent, PointerEvent } from 'react';

import { useRef, useState } from 'react';

import { isPageZoomed } from 'src/utils/pageZoom';

/** How far the pointer goes, in pixels, before a press becomes a drag, and before a drag turns the card. */
const START_DISTANCE = 8;
const TURN_DISTANCE = 56;

/** Where the pointer was put down, and whether it has gone far enough since to pull the card. */
type Press = { isDrag: boolean; pointerId: number; x: number; y: number };

/**
 * Lets a pointer pull the front card sideways. The element that takes the handlers needs
 * `touch-action: pan-y pinch-zoom`: the browser keeps the gestures that scroll and zoom the page. On a zoomed page, it
 * keeps them all.
 * @param onTurn - gets 1 for the next card, pulled to the left, or -1, and how far the card is when it is let go
 * @returns the handlers, and how far the card is pulled, null at rest
 */
export function useCardDrag(onTurn: (step: -1 | 1, distance: number) => void) {
  const [distance, setDistance] = useState<null | number>(null);
  const pressRef = useRef<null | Press>(null);
  const isClickOfDragRef = useRef(false);

  const stop = () => {
    pressRef.current = null;
    setDistance(null);
  };

  const handlers = {
    // the end of a drag over a skill is not a press on it. A finger may end one without a click: the next click can come
    // from the keyboard, which counts none
    onClickCapture(event: MouseEvent) {
      if (isClickOfDragRef.current && event.detail > 0) event.stopPropagation();
      isClickOfDragRef.current = false;
    },
    onPointerCancel: stop,
    onPointerDown({ button, clientX, clientY, isPrimary, pointerId }: PointerEvent) {
      isClickOfDragRef.current = false;
      if (button !== 0 || !isPrimary || isPageZoomed()) return;
      pressRef.current = { isDrag: false, pointerId, x: clientX, y: clientY };
    },
    onPointerMove({ buttons, clientX, clientY, currentTarget, pointerId }: PointerEvent) {
      const press = pressRef.current;
      if (press?.pointerId !== pointerId) return;
      // released outside before the drag captured the pointer: nothing told it here
      if (buttons === 0) {
        stop();
        return;
      }
      const across = clientX - press.x;
      if (!press.isDrag) {
        if (Math.abs(across) < START_DISTANCE || Math.abs(across) < Math.abs(clientY - press.y)) return;
        press.isDrag = true;
        currentTarget.setPointerCapture(pointerId);
      }
      setDistance(across);
    },
    onPointerUp({ clientX, pointerId }: PointerEvent) {
      const press = pressRef.current;
      if (press?.pointerId !== pointerId) return;
      stop();
      if (!press.isDrag) return;
      isClickOfDragRef.current = true;
      const across = clientX - press.x;
      if (Math.abs(across) > TURN_DISTANCE) onTurn(across < 0 ? 1 : -1, across);
    },
  };

  return { distance, handlers };
}
