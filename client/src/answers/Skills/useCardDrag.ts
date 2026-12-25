import type { DOMAttributes } from 'react';

import { useRef, useState } from 'react';

import { getDragStep } from 'src/utils/getDragStep';
import { isPageZoomed } from 'src/utils/pageZoom';

/** How far a pointer goes, in px, before its press becomes a drag. */
const DRAG_DISTANCE = 8;

/** Whether a press has gone far enough, and sideways: the browser scrolls the page under a finger that goes down. */
export const isDrag = ({ across, down }: { across: number; down: number }): boolean =>
  Math.abs(across) >= DRAG_DISTANCE && Math.abs(across) >= Math.abs(down);

/** Where a pointer was put down, and whether it has dragged the card since. */
type Press = { hasDragged: boolean; pointerId: number; x: number; y: number };

type CardDrag = {
  /** For an element with `touch-action: pan-y pinch-zoom`, which leaves the scroll and the zoom to the browser. */
  handlers: Pick<
    DOMAttributes<Element>,
    'onClickCapture' | 'onPointerCancel' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp'
  >;
  /** How far the card is dragged, in px: negative to the left, null at rest. */
  offset: null | number;
};

/** Lets a pointer drag the front card sideways. `onTurn` receives how far it was dragged when the visitor let it go. */
export function useCardDrag(onTurn: (step: -1 | 1, releaseOffset: number) => void): CardDrag {
  const [offset, setOffset] = useState<null | number>(null);
  const pressRef = useRef<null | Press>(null);
  const isClickOfDragRef = useRef(false);

  const stop = () => {
    pressRef.current = null;
    setOffset(null);
  };

  const handlers: CardDrag['handlers'] = {
    // in older browsers, the click that ends a drag reaches the skill under it, in spite of the capture. A finger can
    // end a drag without a click: the next one then comes from a new press, or from the keyboard, whose `detail` is 0
    onClickCapture(event) {
      if (isClickOfDragRef.current && event.detail > 0) event.stopPropagation();
      isClickOfDragRef.current = false;
    },
    onPointerCancel: stop,
    onPointerDown({ button, clientX, clientY, isPrimary, pointerId }) {
      isClickOfDragRef.current = false;
      if (button !== 0 || !isPrimary || isPageZoomed()) return;
      pressRef.current = { hasDragged: false, pointerId, x: clientX, y: clientY };
    },
    onPointerMove({ buttons, clientX, clientY, currentTarget, pointerId }) {
      const press = pressRef.current;
      if (press?.pointerId !== pointerId) return;
      // released outside the deck, before the capture: no pointerup came
      if (buttons === 0) {
        stop();
        return;
      }
      const across = clientX - press.x;
      if (!press.hasDragged) {
        if (!isDrag({ across, down: clientY - press.y })) return;
        press.hasDragged = true;
        currentTarget.setPointerCapture(pointerId);
      }
      setOffset(across);
    },
    onPointerUp({ clientX, pointerId }) {
      const press = pressRef.current;
      if (press?.pointerId !== pointerId) return;
      stop();
      if (!press.hasDragged) return;
      isClickOfDragRef.current = true;
      const across = clientX - press.x;
      const step = getDragStep(across);
      if (step !== 0) onTurn(step, across);
    },
  };

  return { handlers, offset };
}
