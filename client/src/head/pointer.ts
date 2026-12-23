import type { Point } from './types.ts';

/** The mouse, or the last touch of a finger, in CSS pixels from the top left corner of the canvas. */
export type Pointer = { isTouch: boolean; place: Point };

/** A finger does not say that it leaves: its touch is forgotten after this time, in milliseconds. */
const TOUCH_TIME = 1600;

/** Follows the mouse all over the page, and the fingers where they land. Gives null when there is nothing to follow. */
export function watchPointer(host: HTMLElement, onChange: (pointer: null | Pointer) => void): () => void {
  let forgetting: number | undefined;

  function report(event: PointerEvent) {
    clearTimeout(forgetting);
    const { left, top } = host.getBoundingClientRect();
    onChange({ isTouch: event.pointerType === 'touch', place: { x: event.clientX - left, y: event.clientY - top } });
  }
  // a finger that moves scrolls the page: only its press says something
  function onMove(event: PointerEvent) {
    if (event.pointerType !== 'touch') report(event);
  }
  function onPress(event: PointerEvent) {
    if (event.pointerType !== 'touch') return;
    report(event);
    forgetting = window.setTimeout(onChange, TOUCH_TIME, null);
  }
  function onLeave(event: PointerEvent) {
    if (event.pointerType !== 'touch') onChange(null);
  }

  const page = document.documentElement;
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onPress, { passive: true });
  page.addEventListener('pointerleave', onLeave);
  return () => {
    clearTimeout(forgetting);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onPress);
    page.removeEventListener('pointerleave', onLeave);
  };
}
