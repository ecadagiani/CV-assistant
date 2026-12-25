/** The head is seen through coarse cells, which merge into larger ones when it arrives and where the visitor points. */
import type { HeadBox } from '../placement';
import type { Point } from '../types';

import { atRest, clamp, follow, mix, smooth } from '../math';

/** The radii around the center where the cells merge into blocks 4 cells wide (`coarse`) or 2 cells wide (`medium`). */
export type Filter = {
  /** From the middle of the head, in halves of its height. `y` goes up. */
  center: Point;
  coarse: number;
  medium: number;
};

export const OPEN_FILTER: Filter = { center: { x: 0, y: 0 }, coarse: 0, medium: 0 };

type FilterSituation = {
  /** From 1, before the head arrives, to 0 when it is there. */
  arrivalLeft: number;
  head: HeadBox;
  /** Where the visitor points, in CSS pixels of the canvas. */
  pointer: null | Point;
};

/** How far the head reaches on each side of its `middle`, neck included. */
const HEAD_REACH = { height: 1.15, middle: -0.05, width: 0.85 };
/** Around a pointer. */
const TIGHT = { coarse: 0.26, medium: 0.5 };
/** When the head arrives: wider than the head. */
const CLOSED = { center: { x: 0, y: 0.1 }, coarse: 2.2, medium: 2.4 };

const STIFFNESS = { closing: 7, opening: 5 };
/** How fast it goes after the pointer. */
const PURSUIT = 12;
/** Below this share, the filter is open. */
const OPEN = 0.02;

/** The large cells open first, then the medium ones. */
export const arrivingFilter = (arrivalLeft: number): Filter => ({
  center: CLOSED.center,
  coarse: CLOSED.coarse * smooth((arrivalLeft - 0.45) / 0.45),
  medium: CLOSED.medium * smooth((arrivalLeft - 0.08) / 0.55),
});

/** The place that a pointer shows on the head, as the center of a filter; null beside the head. */
export function spotOf(pointer: Point, { center, size }: HeadBox): null | Point {
  const spot = { x: ((pointer.x - center.x) * 2) / size, y: ((center.y - pointer.y) * 2) / size };
  const isOnHead = Math.abs(spot.x) < HEAD_REACH.width && Math.abs(spot.y - HEAD_REACH.middle) < HEAD_REACH.height;
  return isOnHead ? spot : null;
}

export function createFilter() {
  let tightness = atRest(0);
  let center: Point = { x: 0, y: 0 };

  return {
    step: (dt: number, { arrivalLeft, head, pointer }: FilterSituation): { filter: Filter; isMoving: boolean } => {
      const spot = pointer && spotOf(pointer, head);
      if (spot) {
        const pursuit = tightness.value < OPEN ? 1 : 1 - Math.exp(-dt * PURSUIT);
        center = { x: mix(center.x, spot.x, pursuit), y: mix(center.y, spot.y, pursuit) };
      }
      const goal = spot ? 1 : 0;
      tightness = follow(tightness, goal, spot ? STIFFNESS.closing : STIFFNESS.opening, dt);
      const share = tightness.value < OPEN ? 0 : clamp(tightness.value, 0, 1);
      return {
        filter:
          arrivalLeft > 0
            ? arrivingFilter(arrivalLeft)
            : { center, coarse: TIGHT.coarse * share, medium: TIGHT.medium * share },
        isMoving: Math.abs(tightness.value - goal) > OPEN / 10,
      };
    },
  };
}
