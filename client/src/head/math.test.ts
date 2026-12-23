import { describe, expect, it } from 'vitest';

import { atRest, dot, follow, moveToward, normalize, rotate, rotation, smooth } from './math.ts';

describe('smooth', () => {
  it('goes from 0 to 1 and stays there', () => {
    expect([-1, 0, 0.5, 1, 2].map(smooth)).toStrictEqual([0, 0, 0.5, 1, 1]);
  });
});

describe('moveToward', () => {
  it('stops at its goal, from both sides', () => {
    expect(moveToward(0, 1, 0.3)).toBe(0.3);
    expect(moveToward(0.9, 1, 0.3)).toBe(1);
    expect(moveToward(1, 0, 0.3)).toBe(0.7);
    expect(moveToward(0.1, 0, 0.3)).toBe(0);
  });
});

describe('follow', () => {
  function run(framesPerSecond: number, seconds: number) {
    let spring = atRest(0);
    const values: number[] = [];
    for (let frame = 0; frame < seconds * framesPerSecond; frame++) {
      spring = follow(spring, 1, 7, 1 / framesPerSecond);
      values.push(spring.value);
    }
    return values;
  }

  it('reaches its target without going past it', () => {
    const values = run(60, 3);

    expect(Math.max(...values)).toBeLessThanOrEqual(1);
    expect(values.toSorted((a, b) => a - b)).toStrictEqual(values);
    expect(values.at(-1)).toBeCloseTo(1, 4);
  });

  it('goes as fast on a slow computer as on a fast one', () => {
    expect(run(20, 0.5).at(-1)).toBeCloseTo(run(100, 0.5).at(-1) ?? 0, 10);
  });
});

describe('rotation', () => {
  it('turns the face to the right of the screen with a positive yaw, and down with a positive pitch', () => {
    const [x] = rotate(rotation({ pitch: 0, roll: 0, yaw: 0.3 }), [0, 0, 1]);
    const [, y] = rotate(rotation({ pitch: 0.3, roll: 0, yaw: 0 }), [0, 0, 1]);

    expect(x).toBeGreaterThan(0);
    expect(y).toBeLessThan(0);
  });

  it('keeps the lengths and the angles', () => {
    const turn = rotation({ pitch: 0.4, roll: -0.2, yaw: 1.1 });
    const [a, b] = [normalize([1, 2, 3]), normalize([-2, 0.5, 1])];

    expect(dot(rotate(turn, a), rotate(turn, a))).toBeCloseTo(1, 10);
    expect(dot(rotate(turn, a), rotate(turn, b))).toBeCloseTo(dot(a, b), 10);
  });
});
