/** Tells when the mouse is worth a look: it has to travel, and the head leaves it alone for a while after a look. */
import type { Point } from '../types.ts';

/** It catches the eye from this far from the place where the head last saw it, in sizes of the head. */
const TRAVEL = 0.1;
/** It is still moving until this long after its last move, in seconds. */
const STILL_AFTER = 0.2;

export function createMouseWatch() {
  let place: null | Point = null;
  let seenAt: null | Point = null;
  let movedAt = -Infinity;
  let restsUntil = 0;

  const isMoving = (time: number): boolean => time - movedAt < STILL_AFTER;

  return {
    catchesEye: (time: number, headSize: number): boolean => {
      if (!place || !isMoving(time) || time < restsUntil) return false;
      return !seenAt || Math.hypot(place.x - seenAt.x, place.y - seenAt.y) > TRAVEL * headSize;
    },
    follow: (mouse: null | Point, time: number) => {
      if (!mouse || (mouse.x === place?.x && mouse.y === place.y)) return;
      place = mouse;
      movedAt = time;
    },
    isMoving,
    /** The head has seen it, and does not look at it again before that time. */
    leave: (until: number) => {
      seenAt = place;
      restsUntil = until;
    },
    /** Where it was last. */
    place: (): null | Point => place,
    see: () => {
      seenAt = place;
    },
  };
}
