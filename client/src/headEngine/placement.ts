/** Where the head stands on the canvas, and how many cells tall it is. */
import type { Point, Rect, Slot } from './types';

import { atRest, clamp, follow } from './math';

export type Size = Pick<Rect, 'height' | 'width'>;

/** The middle of the head and its height from the chin to the crown, in CSS pixels of the canvas. */
export type HeadBox = { center: Point; size: number };

export type Placement = {
  head: HeadBox;
  heightInCells: number;
  isMoving: boolean;
};

/** How far the head reaches from its middle, in heights of the head: some of the neck shows under the chin. */
const EXTENT = { above: 0.47, below: 0.67 };
/** The share of its slot's width that the head may fill. */
const FILL = 0.94;

/** In pixels, not in rem: the cells do not grow with the font size either. */
const PHONE_WIDTH = 600;
/**
 * The side of a cell in CSS pixels, and the width that the head needs, in heights of the head: enough to turn, or just
 * to face the visitor in the narrow slot of a phone.
 */
const DRAWINGS = { page: { cell: 10, width: 0.86 }, phone: { cell: 20 / 3, width: 0.74 } };
const drawingOn = (canvas: Size) => (canvas.width < PHONE_WIDTH ? DRAWINGS.phone : DRAWINGS.page);

/** Fewer cells do not make a face, and more would show too much of it. */
const HEIGHT_IN_CELLS = { max: 96, min: 26 };

/** The largest head that fits in its slot. */
export function placeHead(slot: Rect, canvas: Size): HeadBox {
  const size = Math.max(
    1,
    Math.min(slot.height / (EXTENT.above + EXTENT.below), (slot.width * FILL) / drawingOn(canvas).width),
  );
  return {
    center: {
      x: slot.x + slot.width / 2,
      y: slot.y + slot.height / 2 - ((EXTENT.below - EXTENT.above) / 2) * size,
    },
    size,
  };
}

/** The cells keep their size on the screen, so a smaller head has fewer of them. */
export const measureInCells = ({ size }: HeadBox, canvas: Size): number =>
  clamp(2 * Math.round(size / drawingOn(canvas).cell / 2), HEIGHT_IN_CELLS.min, HEIGHT_IN_CELLS.max);

/** Above the canvas: a head without a slot leaves by the top. */
const outOfSight = ({ center, size }: HeadBox): HeadBox => ({ center: { x: center.x, y: -size }, size });

/**
 * The room is sized from the head, even on a canvas where the head has had no slot yet. This height is fixed, because a
 * keyboard makes the canvas shorter for a while.
 */
const usualSlot = ({ width }: Size): Rect => ({ height: 240, width, x: 0, y: 0 });

const STIFFNESS = 7;
/** Closer than this, in pixels, the head has arrived. */
const ARRIVED = 0.1;
/** How long the slot must have settled before the head gets a new grid, in seconds: a new grid changes every cell. */
const REGRID_DELAY = 0.26;

const standAt = ({ center, size }: HeadBox) => ({ size: atRest(size), x: atRest(center.x), y: atRest(center.y) });
type Motion = ReturnType<typeof standAt>;

const glide = (from: Motion, { center, size }: HeadBox, dt: number): Motion => ({
  size: follow(from.size, size, STIFFNESS, dt),
  x: follow(from.x, center.x, STIFFNESS, dt),
  y: follow(from.y, center.y, STIFFNESS, dt),
});

/** In pixels: the largest difference between two places. */
const gapBetween = (a: HeadBox, b: HeadBox): number =>
  Math.max(Math.abs(a.center.x - b.center.x), Math.abs(a.center.y - b.center.y), Math.abs(a.size - b.size));

type PlacementSituation = { canvas: Size; isStill: boolean; slot: null | Slot };

const NOWHERE: HeadBox = { center: { x: 0, y: 0 }, size: 0 };

/** Glides the head to its slot when the slot moves, and out of sight when there is none. */
export function createPlacement(): { step: (dt: number, situation: PlacementSituation) => Placement } {
  /** The last place of the head and the width of its canvas: the room keeps this size once the head has left. */
  let home: { canvasWidth: number; head: HeadBox } | null = null;
  let previousGoal = NOWHERE;
  let motion = standAt(NOWHERE);
  let heightInCells = HEIGHT_IN_CELLS.min;
  let settledFor = 0;
  let isGone = true;

  return {
    step: (dt, { canvas, isStill, slot }) => {
      if (slot) {
        home = { canvasWidth: slot.canvasWidth, head: placeHead(slot, canvas) };
      } else if (home?.canvasWidth !== canvas.width) {
        // the last place can be outside the new canvas: the head does not leave from there
        home = { canvasWidth: canvas.width, head: placeHead(usualSlot(canvas), canvas) };
        isGone = true;
      }
      const goal = slot ? home.head : outOfSight(home.head);
      settledFor = gapBetween(previousGoal, goal) === 0 ? settledFor + dt : 0;
      previousGoal = goal;

      // after an absence it is there at once, instead of crossing the page from its old place
      const isJumping = isStill || isGone;
      motion = isJumping ? standAt(goal) : glide(motion, goal, dt);
      const head = { center: { x: motion.x.value, y: motion.y.value }, size: motion.size.value };
      const isGliding = gapBetween(head, goal) > ARRIVED;
      isGone = !slot && !isGliding;

      const isRegridding = !isJumping && slot !== null && settledFor < REGRID_DELAY;
      if (slot && !isRegridding) heightInCells = measureInCells(goal, canvas);

      return {
        // once out of sight, it skips the end of its glide: the room would still change a little
        head: isGone ? goal : head,
        heightInCells,
        isMoving: isGliding || isRegridding,
      };
    },
  };
}
