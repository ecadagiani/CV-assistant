import type { Vector } from '../../math';
import type { HeadBox, Size } from '../../placement';

import { smooth } from '../../math';

/** In halves of the height of the head. */
export type Camera = {
  distance: number;
  /** The middle of the head on the canvas, in pixels from the bottom left corner. */
  headCenter: readonly [x: number, y: number];
  /** What a pixel covers of the plane that goes through the middle of the head. */
  pixelSize: number;
  room: { max: Vector; min: Vector };
  /** From 0 to 1: a small head is far from the walls, and casts no shadow on them. */
  shadowStrength: number;
};

/** A smaller head is seen from further away, but less than in proportion: it keeps some perspective. */
const DISTANCE = { curve: 0.72, reference: 5.4, viewHeight: 3.226 };
/** The share of the canvas that each side of the back wall takes, from its middle, and the depth behind the head. */
const BACK_WALL = { above: 0.9, below: 0.72, beside: 0.84, depth: 0.95 };
/** How much of the height of the canvas a head fills when its shadow appears, and when it is whole. */
const SHADOW = { appears: 0.14, isWhole: 0.4 };

/**
 * Frames the head at the size that the page gives it, in a room made to the size of the canvas: the whole back wall is
 * always in sight. `scale` is the number of pixels per CSS pixel.
 */
export function frameHead({ center, size }: HeadBox, canvas: Size, scale: number): Camera {
  const unit = size / 2; // half of the head, in CSS pixels
  const viewHeight = canvas.height / unit;
  const viewWidth = canvas.width / unit;
  const distance = DISTANCE.reference * (viewHeight / DISTANCE.viewHeight) ** DISTANCE.curve;

  // the middle of the canvas, seen from the head
  const middleX = (canvas.width / 2 - center.x) / unit;
  const middleY = (center.y - canvas.height / 2) / unit;
  const depth = BACK_WALL.depth * viewHeight;
  const spread = (distance + depth) / distance; // the back wall is further than the head: the canvas shows more of it
  const beside = (BACK_WALL.beside * viewWidth) / 2;

  return {
    distance,
    headCenter: [center.x * scale, (canvas.height - center.y) * scale],
    pixelSize: 1 / (unit * scale),
    room: {
      max: [(middleX + beside) * spread, (middleY + (BACK_WALL.above * viewHeight) / 2) * spread, distance],
      min: [(middleX - beside) * spread, (middleY - (BACK_WALL.below * viewHeight) / 2) * spread, -depth],
    },
    shadowStrength: smooth((size / canvas.height - SHADOW.appears) / (SHADOW.isWhole - SHADOW.appears)),
  };
}
