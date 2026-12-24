import type { FocusEvent, PointerEvent } from 'react';

import { useState } from 'react';

/** They go on the card or the line of an event. */
export type LitHandlers = {
  onBlur: (event: FocusEvent) => void;
  onFocus: (event: FocusEvent) => void;
  onPointerLeave: () => void;
  onPointerOver: (event: PointerEvent) => void;
};

type LitEvent = {
  litId: null | string;
  toLitHandlers: (eventId: string) => LitHandlers;
};

/** React bubbles the events of a dialog up to the card that opened it, although the dialog is elsewhere in the page. */
const isInDialog = (element: EventTarget | null) => element instanceof Element && element.closest('dialog') !== null;

/** The event whose months stand out: the one under the mouse, else the one that has the keyboard focus. */
export function useLitEvent(): LitEvent {
  const [focusedId, setFocusedId] = useState<null | string>(null);
  const [pointedId, setPointedId] = useState<null | string>(null);

  const toLitHandlers = (eventId: string): LitHandlers => ({
    onBlur({ relatedTarget, target }) {
      if (!isInDialog(target) && !isInDialog(relatedTarget)) setFocusedId(null);
    },
    onFocus({ relatedTarget, target }) {
      // after a tap, the focus that a dialog gives back is visible in Safari: the event would stay lit
      if (isInDialog(target) || isInDialog(relatedTarget)) return;
      if (target.matches(':focus-visible')) setFocusedId(eventId);
    },
    onPointerLeave() {
      setPointedId(null);
    },
    onPointerOver({ pointerType, target }) {
      setPointedId(pointerType === 'mouse' && !isInDialog(target) ? eventId : null);
    },
  });

  return { litId: pointedId ?? focusedId, toLitHandlers };
}
