import type { TouchEvent } from 'react';

import { useRef } from 'react';

import { isPageZoomed } from 'src/utils/pageZoom';

/** How far a finger goes, in pixels, for a swipe and not a tap that slipped. */
const SWIPE_DISTANCE = 56;

/**
 * Tells when one finger goes sideways over an element. It listens to the touches rather than to the pointer, which
 * needs a touch-action that would keep the visitor from moving around a picture they zoomed.
 * @param onSwipe - gets 1 for the next one, when the finger goes to the left, and -1 for the previous one
 */
export function useSwipe(onSwipe: (step: -1 | 1) => void) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchEnd({ changedTouches }: TouchEvent) {
      const start = startRef.current;
      const touch = changedTouches[0];
      startRef.current = null;
      if (!start || !touch) return;
      const across = touch.clientX - start.x;
      const down = touch.clientY - start.y;
      if (Math.abs(across) > SWIPE_DISTANCE && Math.abs(across) > Math.abs(down)) onSwipe(across < 0 ? 1 : -1);
    },
    // a second finger on another part of the page: this element does not learn that it was put down
    onTouchMove({ touches }: TouchEvent) {
      if (touches.length > 1) startRef.current = null;
    },
    onTouchStart({ touches }: TouchEvent) {
      const touch = touches[0];
      startRef.current =
        touch && touches.length === 1 && !isPageZoomed() ? { x: touch.clientX, y: touch.clientY } : null;
    },
  };
}
