import type { FocusEvent, PointerEvent } from 'react';

import { useState } from 'react';

const isInDialog = (element: EventTarget | null) => element instanceof Element && element.closest('dialog') !== null;

/**
 * Whether the focus goes from a card or a line to its detail, moves there or comes back: the card stays as it was before.
 * Safari makes the focus that comes back visible even for a finger, and the card would stay lit until the next tap.
 */
const isAboutDetail = ({ relatedTarget, target }: FocusEvent) => isInDialog(target) || isInDialog(relatedTarget);

/**
 * The event whose squares stand out: the one under the mouse, else the one that holds the focus of the keyboard.
 * @returns its id, and the handlers of the card or the line of an event
 */
export function useLitEvent() {
  const [focusedId, setFocusedId] = useState<null | string>(null);
  const [pointedId, setPointedId] = useState<null | string>(null);

  const toHandlers = (id: string) => ({
    onBlur(event: FocusEvent) {
      if (!isAboutDetail(event)) setFocusedId(null);
    },
    onFocus(event: FocusEvent) {
      if (!isAboutDetail(event) && event.target.matches(':focus-visible')) setFocusedId(id);
    },
    onPointerLeave() {
      setPointedId(null);
    },
    /** Told by the detail too, which React keeps inside the card: a mouse over it is not over the card. */
    onPointerOver({ pointerType, target }: PointerEvent) {
      setPointedId(pointerType === 'mouse' && !isInDialog(target) ? id : null);
    },
  });

  return { litId: pointedId ?? focusedId, toHandlers };
}
