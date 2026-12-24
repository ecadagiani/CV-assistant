import { describe, expect, it } from 'vitest';

import { createFilter, OPEN_FILTER } from './filter.ts';

const FRAME = 1 / 60;
const FOCUS = { center: { x: 1000, y: 400 }, size: 400 };
const ON_THE_BROW = { x: 1050, y: 300 };

function play(
  filter: ReturnType<typeof createFilter>,
  seconds: number,
  stage: Partial<Parameters<ReturnType<typeof createFilter>['step']>[1]>,
) {
  const full = { arrival: 0, focus: FOCUS, pointer: null, ...stage };
  let last = filter.step(FRAME, full);
  for (let frame = 1; frame < Math.round(seconds / FRAME); frame++) last = filter.step(FRAME, full);
  return last;
}

describe('the filter', () => {
  it('is open', () => {
    expect(play(createFilter(), 1, {})).toStrictEqual({ filter: OPEN_FILTER, isMoving: false });
  });

  it('closes around the mouse on the head, then opens when it leaves', () => {
    const filter = createFilter();
    const closed = play(filter, 3, { pointer: ON_THE_BROW });

    expect(closed.filter.center.x).toBeCloseTo(0.25, 6);
    expect(closed.filter.center.y).toBeCloseTo(0.5, 6);
    expect(closed.filter.coarse).toBeCloseTo(0.26, 3);
    expect(closed.filter.medium).toBeGreaterThan(closed.filter.coarse);
    expect(closed.isMoving).toBe(false);

    expect(play(filter, FRAME, {}).isMoving).toBe(true);
    expect(play(filter, 3, {}).filter.coarse).toBe(0);
  });

  it('starts where the mouse is, not where it was closed before', () => {
    const filter = createFilter();
    play(filter, 1, { pointer: ON_THE_BROW });
    play(filter, 3, {});
    const { filter: closing } = play(filter, FRAME, { pointer: { x: 900, y: 500 } });

    expect(closing.center).toStrictEqual({ x: -0.5, y: -0.5 });
  });

  it('ignores a pointer beside the head', () => {
    const pointer = { x: 400, y: 400 };

    expect(play(createFilter(), 1, { pointer }).filter.coarse).toBe(0);
  });

  it('covers the head before it arrives, then uncovers it', () => {
    const coarse = [1, 0.7, 0.4, 0.01].map((arrival) => play(createFilter(), FRAME, { arrival }).filter.coarse);

    expect(coarse[0]).toBe(2.2);
    expect(coarse).toStrictEqual(coarse.toSorted((a, b) => b - a));
    expect(coarse.at(-1)).toBe(0);
  });
});
