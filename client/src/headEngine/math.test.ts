import { describe, expect, it } from 'vitest';

import { atRest, follow, moveToward, normalize, rotate, rotation, smooth } from './math';

describe('smooth', () => {
  it.each([
    { share: -1, smoothed: 0 },
    { share: 0, smoothed: 0 },
    { share: 0.25, smoothed: 0.15625 },
    { share: 0.5, smoothed: 0.5 },
    { share: 1, smoothed: 1 },
    { share: 2, smoothed: 1 },
  ])('should give $smoothed when the share is $share', ({ share, smoothed }) => {
    expect(smooth(share)).toBe(smoothed);
  });
});

describe('moveToward', () => {
  it.each([
    { goal: 1, moved: 0.3, value: 0 },
    { goal: 1, moved: 1, value: 0.9 },
    { goal: 0, moved: 0.7, value: 1 },
    { goal: 0, moved: 0, value: 0.1 },
  ])('should go from $value to $moved when the goal is $goal and the step 0.3', ({ goal, moved, value }) => {
    expect(moveToward(value, goal, 0.3)).toBe(moved);
  });
});

describe('follow', () => {
  it('should have reached its goal when enough time has passed', () => {
    const spring = follow(atRest(0), 1, 7, 3);

    expect(spring.value).toBeCloseTo(1, 4);
  });

  it('should be at 1 - 2 / e of the way when the time is the inverse of the stiffness', () => {
    const spring = follow(atRest(0), 1, 1, 1);

    expect(spring.value).toBeCloseTo(0.264, 3);
  });

  it('should reach the same place when the same time takes two frames', () => {
    const halfway = follow(atRest(0), 1, 1, 0.5);

    const spring = follow(halfway, 1, 1, 0.5);

    expect(spring.value).toBeCloseTo(0.264, 3);
  });
});

describe('normalize', () => {
  it('should keep the direction when the length becomes 1', () => {
    expect(normalize([0, 3, 4])).toStrictEqual([0, 0.6, 0.8]);
  });
});

describe('rotation', () => {
  it('should turn the face to the right of the screen when the yaw is positive', () => {
    const [x] = rotate(rotation({ pitch: 0, roll: 0, yaw: Math.PI / 2 }), [0, 0, 1]);

    expect(x).toBeCloseTo(1);
  });

  it('should turn the face down when the pitch is positive', () => {
    const [, y] = rotate(rotation({ pitch: Math.PI / 2, roll: 0, yaw: 0 }), [0, 0, 1]);

    expect(y).toBeCloseTo(-1);
  });

  it('should lean the crown to the left of the screen when the roll is positive', () => {
    const [x] = rotate(rotation({ pitch: 0, roll: Math.PI / 2, yaw: 0 }), [0, 1, 0]);

    expect(x).toBeCloseTo(-1);
  });

  it('should keep the length of a vector when the three angles are mixed', () => {
    const turned = rotate(rotation({ pitch: 0.4, roll: -0.2, yaw: 1.1 }), [2, 3, 6]);

    expect(Math.hypot(...turned)).toBeCloseTo(7);
  });
});
