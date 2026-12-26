import type { DOMAttributes } from 'react';

import { useRef } from 'react';

import { getDragStep } from 'src/utils/getDragStep';
import { isPageZoomed } from 'src/utils/pageZoom';

type SwipeHandlers = Pick<DOMAttributes<Element>, 'onTouchEnd' | 'onTouchMove' | 'onTouchStart'>;

/**
 * Calls `onSwipe` when one finger moves sideways over an element: 1 for the next picture, -1 for the previous one. It
 * listens to touch events because pointer events need a `touch-action`, which would stop the visitor from moving around
 * a zoomed picture.
 */
export function useSwipe(onSwipe: (step: -1 | 1) => void): SwipeHandlers {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchEnd({ changedTouches }) {
      const start = startRef.current;
      const touch = changedTouches[0];
      startRef.current = null;
      if (!start || !touch) return;
      const across = touch.clientX - start.x;
      const down = touch.clientY - start.y;
      const step = getDragStep(across);
      if (step !== 0 && Math.abs(across) > Math.abs(down)) onSwipe(step);
    },
    onTouchMove({ touches }) {
      // a second finger on another part of the page: this element gets no touchstart for it
      if (touches.length > 1) startRef.current = null;
    },
    onTouchStart({ touches }) {
      const touch = touches[0];
      const isAlone = touch && touches.length === 1;
      startRef.current = isAlone && !isPageZoomed() ? { x: touch.clientX, y: touch.clientY } : null;
    },
  };
}
