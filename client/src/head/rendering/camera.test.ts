import { describe, expect, it } from 'vitest';

import type { Focus } from '../placement.ts';
import type { Camera } from './camera.ts';

import { frameHead } from './camera.ts';

const CANVAS = { height: 900, width: 1440 };
const SCALE = 2;
const RIGHT: Focus = { center: { x: 1100, y: 420 }, size: 560 };
const SMALL: Focus = { center: { x: 210, y: 130 }, size: 160 };

/** Where a point of the room is on the canvas, in CSS pixels from the top left corner. */
function project([x, y, z]: readonly [number, number, number], { distance, headCenter, pixelSize }: Camera) {
  const shrink = distance / (distance - z);
  return {
    x: (headCenter[0] + (x * shrink) / pixelSize) / SCALE,
    y: CANVAS.height - (headCenter[1] + (y * shrink) / pixelSize) / SCALE,
  };
}

describe('the camera', () => {
  it('draws the head at the size of its focus: it is two units high', () => {
    expect(2 / frameHead(RIGHT, CANVAS, SCALE).pixelSize).toBeCloseTo(560 * SCALE, 6);
  });

  it.each([
    ['a large head on the right', RIGHT],
    ['a small head in a corner', SMALL],
  ])('shows the same back wall behind %s', (_, focus) => {
    const camera = frameHead(focus, CANVAS, SCALE);
    const { max, min } = camera.room;
    const topRight = project([max[0], max[1], min[2]], camera);
    const bottomLeft = project([min[0], min[1], min[2]], camera);

    expect(topRight.x / CANVAS.width).toBeCloseTo(0.92, 6);
    expect(topRight.y / CANVAS.height).toBeCloseTo(0.05, 6);
    expect(bottomLeft.x / CANVAS.width).toBeCloseTo(0.08, 6);
    expect(bottomLeft.y / CANVAS.height).toBeCloseTo(0.86, 6);
  });

  it('only lets a large head cast a shadow on the walls', () => {
    const strength = (size: number) => frameHead({ ...RIGHT, size }, CANVAS, SCALE).shadowStrength;

    expect([100, 126, 360, 560].map(strength)).toStrictEqual([0, 0, 1, 1]);
    expect(strength(240)).toBeGreaterThan(0);
  });
});
