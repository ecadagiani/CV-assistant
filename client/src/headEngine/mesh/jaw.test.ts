import { describe, expect, it } from 'vitest';

import { openJaw } from './jaw';

describe('openJaw', () => {
  it.each([
    { height: 0.92, name: 'P1', part: 'crown', point: [0.25, 0.92, 0.28] },
    { height: -0.632, name: 'K4', part: 'cheek', point: [0.405, -0.6, 0.53] },
    { height: -1.051, name: 'H1', part: 'chin', point: [0.175, -0.885, 0.77] },
  ] as const)('should bring the $part to $height when the mouth is open', ({ height, name, point }) => {
    expect(openJaw(name, point, 1)[1]).toBeCloseTo(height, 3);
  });

  it('should open a cavity behind the lips when the mouth is open', () => {
    expect(openJaw('C0', [0, 0, 0], 1)).toStrictEqual([0.05, -0.14, -0.34]);
  });
});
