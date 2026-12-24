/** Where the head stands in the canvas, and how many cells high it is. */
import type { Point, Rect, Slot } from './types';

import { atRest, clamp, follow } from './math';

export type Size = Pick<Rect, 'height' | 'width'>;

/** The middle of the head, in CSS pixels of the canvas, and its height from the chin to the crown. */
export type Focus = { center: Point; size: number };

export type Placement = {
  focus: Focus;
  /** From the chin to the crown. */
  heightInCells: number;
  isMoving: boolean;
};

/** What the head covers around its center, in sizes of the head: a part of the neck shows under the chin. */
const EXTENT = { above: 0.47, below: 0.67 };
/** The share of the width of its slot that it fills at most. */
const FILL = 0.94;

/** Under this width the canvas is the one of a phone. In pixels: the cells are a drawing, they do not grow with the font. */
const PHONE_WIDTH = 600;
/**
 * The side of a cell in CSS pixels, and the width kept for the head, in sizes of the head: 0.86 when it turns, 0.74 when
 * it does not. On a phone its slot is so narrow that it may lean over the edge when it turns.
 */
const DRAWINGS = { page: { cell: 10, width: 0.86 }, phone: { cell: 20 / 3, width: 0.74 } };
const drawingOn = (canvas: Size) => (canvas.width < PHONE_WIDTH ? DRAWINGS.phone : DRAWINGS.page);

/** Fewer cells do not make a face, and more would say too much of it. */
const HEIGHT_IN_CELLS = { max: 96, min: 26 };

/** The largest head that fits in its slot. */
export function placeHead(slot: Rect, canvas: Size): Focus {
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

/** The height of a head in cells, which keep their size on the screen: a smaller head has fewer. */
export const measureInCells = ({ size }: Focus, canvas: Size): number =>
  clamp(2 * Math.round(size / drawingOn(canvas).cell / 2), HEIGHT_IN_CELLS.min, HEIGHT_IN_CELLS.max);

/** Without a slot, the head leaves by the top of the canvas. */
const outOfSight = ({ center, size }: Focus): Focus => ({ center: { x: center.x, y: -size }, size });

/**
 * The room is drawn to the measure of the head: until it has a slot at this width, it takes the usual one. Its height, in
 * pixels, is between the slot of a phone and the one of a tablet. It is no share of the canvas: a page that opens or turns
 * above a keyboard is shorter, and the room would keep that measure once the keyboard closes.
 */
const usualSlot = ({ width }: Size): Rect => ({ height: 240, width, x: 0, y: 0 });

const isSame = (a: Focus | null, b: Focus): boolean =>
  a?.size === b.size && a.center.x === b.center.x && a.center.y === b.center.y;

const STIFFNESS = 7;
/** Closer than this, in pixels, the head has arrived. */
const ARRIVED = 0.1;
/** The grid is built again once the slot has stood still for this long, in seconds: every cell changes at once. */
const REGRID_DELAY = 0.26;

type Stage = { canvas: Size; isCalm: boolean; slot: null | Slot };

/**
 * Keeps the head in its slot: it glides there when the slot moves, and leaves when there is none. The room stays then as
 * the head left it, even when a keyboard or a bar of the browser changes the height of the canvas.
 */
export function createPlacement(): { step: (dt: number, stage: Stage) => Placement } {
  let x = atRest(0);
  let y = atRest(0);
  let size = atRest(0);
  let target: Focus | null = null;
  /** The place that the head leaves, for the room to stay as it is, and the width of the canvas that it belongs to. */
  let home: { canvasWidth: number; focus: Focus } | null = null;
  let heightInCells = HEIGHT_IN_CELLS.min;
  let sinceMove = 0;
  let isGone = true;

  return {
    step: (dt, { canvas, isCalm, slot }) => {
      if (slot) {
        home = { canvasWidth: slot.canvasWidth, focus: placeHead(slot, canvas) };
      } else if (home?.canvasWidth !== canvas.width) {
        // a place of another canvas can be outside the room of this one: the head does not leave from there
        home = { canvasWidth: canvas.width, focus: placeHead(usualSlot(canvas), canvas) };
        isGone = true;
      }
      const goal = slot ? home.focus : outOfSight(home.focus);
      sinceMove = isSame(target, goal) ? sinceMove + dt : 0;
      target = goal;

      // after an absence it is there at once: it would cross the page from the place it left
      const isJumping = isCalm || isGone;
      if (isJumping) {
        x = atRest(goal.center.x);
        y = atRest(goal.center.y);
        size = atRest(goal.size);
      } else {
        x = follow(x, goal.center.x, STIFFNESS, dt);
        y = follow(y, goal.center.y, STIFFNESS, dt);
        size = follow(size, goal.size, STIFFNESS, dt);
      }
      const away = [x.value - goal.center.x, y.value - goal.center.y, size.value - goal.size].map(Math.abs);
      const isGliding = Math.max(...away) > ARRIVED;
      isGone = !slot && !isGliding;

      const isRegridding = !isJumping && slot !== null && sinceMove < REGRID_DELAY;
      if (slot && !isRegridding) heightInCells = measureInCells(goal, canvas);

      return {
        // out of sight it does not even finish its glide: the room behind it would change a little at the next step
        focus: isGone ? goal : { center: { x: x.value, y: y.value }, size: size.value },
        heightInCells,
        isMoving: isGliding || isRegridding,
      };
    },
  };
}
