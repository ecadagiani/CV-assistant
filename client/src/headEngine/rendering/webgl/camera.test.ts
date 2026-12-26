import { describe, expect, it } from 'vitest';

import { frameHead } from './camera';

const CANVAS = { height: 900, width: 1440 };

describe('frameHead', () => {
  it('should count from the bottom left corner when it places the head', () => {
    const { headCenter } = frameHead({ center: { x: 1100, y: 420 }, size: 560 }, CANVAS, 2);

    expect(headCenter).toStrictEqual([2200, 960]);
  });

  it('should cover 0.002 units with a pixel when a head of 2 units is 1000 pixels tall', () => {
    const { pixelSize } = frameHead({ center: { x: 1100, y: 420 }, size: 500 }, CANVAS, 2);

    expect(pixelSize).toBe(0.002);
  });

  it('should put the walls around the canvas when the head stands on its right', () => {
    const { room } = frameHead({ center: { x: 945, y: 450 }, size: 450 }, CANVAS, 1);

    // how far each side of the room is from the middle of the head, in halves of its height
    expect(room).toStrictEqual({
      max: [expect.closeTo(2.705), expect.closeTo(2.885), expect.closeTo(6.304)], // right, ceiling, camera
      min: [expect.closeTo(-5.911), expect.closeTo(-2.308), expect.closeTo(-3.8)], // left, floor, back
    });
  });

  // the shadow appears when the head fills 14 % of the 900 px of the canvas, and is whole at 40 %
  it.each([
    { size: 126, strength: 0 },
    { size: 243, strength: 0.5 },
    { size: 360, strength: 1 },
  ])('should cast $strength of a shadow on the walls when the head is $size px tall', ({ size, strength }) => {
    const { shadowStrength } = frameHead({ center: { x: 720, y: 450 }, size }, CANVAS, 1);

    expect(shadowStrength).toBeCloseTo(strength);
  });
});
