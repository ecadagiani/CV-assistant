import type { Point } from './types';

/** The mouse, or the last press of a finger, in CSS pixels from the top left corner of the canvas. */
export type Pointer = { isTouch: boolean; place: Point };

/** The press of a finger is short: the head reacts to it for this long, in milliseconds. */
const TOUCH_TIME = 1600;

/** Follows the mouse over the whole page, and the presses of a finger. Reports null when there is nothing to follow. */
export function watchPointer(host: HTMLElement, onChange: (pointer: null | Pointer) => void): () => void {
  let touchTimeout: number | undefined;

  function report(event: PointerEvent) {
    clearTimeout(touchTimeout);
    const { left, top } = host.getBoundingClientRect();
    onChange({ isTouch: event.pointerType === 'touch', place: { x: event.clientX - left, y: event.clientY - top } });
  }
  function onMove(event: PointerEvent) {
    if (event.pointerType !== 'touch') report(event); // a finger that moves scrolls the page
  }
  function onPress(event: PointerEvent) {
    if (event.pointerType !== 'touch') return;
    report(event);
    touchTimeout = window.setTimeout(onChange, TOUCH_TIME, null);
  }
  function onLeave(event: PointerEvent) {
    if (event.pointerType !== 'touch') onChange(null);
  }

  const page = document.documentElement;
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onPress, { passive: true });
  page.addEventListener('pointerleave', onLeave);
  return () => {
    clearTimeout(touchTimeout);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onPress);
    page.removeEventListener('pointerleave', onLeave);
  };
}
