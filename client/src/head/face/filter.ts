/** The filter lets only coarse cells through. It tightens where the visitor looks too closely, and never opens further. */
import type { Focus } from '../placement.ts';
import type { Point } from '../types.ts';

import { atRest, clamp, follow, mix, smooth } from '../math.ts';

/** Where the cells merge: into blocks of four inside `coarse`, of two inside `medium`. */
export type Filter = {
  /** From the middle of the head, in halves of its height, upward. */
  center: Point;
  coarse: number;
  medium: number;
};

export const OPEN_FILTER: Filter = { center: { x: 0, y: 0 }, coarse: 0, medium: 0 };

type FilterStage = {
  /** From 1, before the head arrives, to 0 when it is there. */
  arrival: number;
  focus: Focus;
  /** Where the visitor points, in CSS pixels of the canvas. */
  pointer: null | Point;
};

/** The room of the head around its center, neck included. */
const HEAD_ROOM = { height: 1.15, middle: -0.05, width: 0.85 };
/** The radius of each block, around a pointer. */
const TIGHT = { coarse: 0.26, medium: 0.5 };
/** The same when the head arrives: wider than the head, then nothing. They close one after the other. */
const ARRIVING = { center: { x: 0, y: 0.1 }, coarse: 2.2, medium: 2.4 };

const STIFFNESS = { closing: 7, opening: 5 };
/** How fast it goes after the pointer. */
const PURSUIT = 12;
/** Under this share it is open. */
const OPEN = 0.02;

const arrivingFilter = (arrival: number): Filter => ({
  center: ARRIVING.center,
  coarse: ARRIVING.coarse * smooth((arrival - 0.45) / 0.45),
  medium: ARRIVING.medium * smooth((arrival - 0.08) / 0.55),
});

export function createFilter() {
  let tightness = atRest(0);
  let center: Point = { x: 0, y: 0 };

  function spotOf(pointer: null | Point, { center: head, size }: Focus): null | Point {
    if (!pointer) return null;
    const spot = { x: ((pointer.x - head.x) * 2) / size, y: ((head.y - pointer.y) * 2) / size };
    const isOnHead = Math.abs(spot.x) < HEAD_ROOM.width && Math.abs(spot.y - HEAD_ROOM.middle) < HEAD_ROOM.height;
    return isOnHead ? spot : null;
  }

  return {
    step: (dt: number, { arrival, focus, pointer }: FilterStage): { filter: Filter; isMoving: boolean } => {
      const spot = spotOf(pointer, focus);
      if (spot) {
        const pursuit = tightness.value < OPEN ? 1 : 1 - Math.exp(-dt * PURSUIT);
        center = { x: mix(center.x, spot.x, pursuit), y: mix(center.y, spot.y, pursuit) };
      }
      const goal = spot ? 1 : 0;
      tightness = follow(tightness, goal, spot ? STIFFNESS.closing : STIFFNESS.opening, dt);
      const share = tightness.value < OPEN ? 0 : clamp(tightness.value, 0, 1);
      return {
        filter:
          arrival > 0
            ? arrivingFilter(arrival)
            : { center, coarse: TIGHT.coarse * share, medium: TIGHT.medium * share },
        isMoving: Math.abs(tightness.value - goal) > OPEN / 10,
      };
    },
  };
}
