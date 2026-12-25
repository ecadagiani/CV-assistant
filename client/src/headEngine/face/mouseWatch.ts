/** Tells when the mouse is worth a look: it has to travel, and is left alone for a while after each look. */
import type { Point } from '../types';

/** How far it must go from the place where the head last saw it, in heights of the head. */
const TRAVEL = 0.1;
/** How long after its last move it still counts as moving, in seconds. */
const STILL_AFTER = 0.2;

export function createMouseWatch() {
  let place: null | Point = null;
  let seenPlace: null | Point = null;
  let movedAt = -Infinity;
  let restsUntil = 0;

  const isMoving = (time: number): boolean => time - movedAt < STILL_AFTER;

  return {
    catchesEye: (time: number, headSize: number): boolean => {
      if (!place || !isMoving(time) || time < restsUntil) return false;
      return !seenPlace || Math.hypot(place.x - seenPlace.x, place.y - seenPlace.y) > TRAVEL * headSize;
    },
    follow: (mouse: null | Point, time: number) => {
      if (!mouse || (mouse.x === place?.x && mouse.y === place.y)) return;
      place = mouse;
      movedAt = time;
    },
    isMoving,
    /** The head looks elsewhere, and does not come back to the mouse before that time. */
    leave: (until: number) => {
      seenPlace = place;
      restsUntil = until;
    },
    /** The last one known, even once the mouse has left the page. */
    place: (): null | Point => place,
  };
}
