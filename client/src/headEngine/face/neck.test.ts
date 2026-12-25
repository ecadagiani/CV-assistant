import { describe, expect, it } from 'vitest';

import { createNeck } from './neck';

describe('createNeck', () => {
  it('should have turned to its goal when three seconds have passed', () => {
    const { pitch, roll, yaw } = createNeck().step(3, { pitch: 0.5, roll: 0.1, stiffness: 4, yaw: 0.7 });

    expect(pitch).toBeCloseTo(0.5, 2);
    expect(roll).toBeCloseTo(0.1, 2);
    expect(yaw).toBeCloseTo(0.7, 2);
  });

  it('should start gently when its goal jumps by a radian', () => {
    const { yaw } = createNeck().step(0.016, { pitch: 0.09, roll: 0, stiffness: 4, yaw: 0.7 });

    expect(yaw).toBeCloseTo(-0.3, 3);
  });
});
