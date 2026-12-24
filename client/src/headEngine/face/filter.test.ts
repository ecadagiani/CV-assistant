import { describe, expect, it } from 'vitest';

import { arrivingFilter, createFilter, spotOf } from './filter';

/** A head 400 pixels high. */
const FOCUS = { center: { x: 1000, y: 400 }, size: 400 };

describe('spotOf', () => {
  it('should be in halves of the height of the head when the pointer is on it', () => {
    expect(spotOf({ x: 1050, y: 300 }, FOCUS)).toStrictEqual({ x: 0.25, y: 0.5 });
  });

  it.each([
    { pointer: { x: 400, y: 400 }, side: 'beside' },
    { pointer: { x: 1000, y: 100 }, side: 'above' },
    { pointer: { x: 1000, y: 700 }, side: 'below' },
  ])('should be null when the pointer is $side the head', ({ pointer }) => {
    expect(spotOf(pointer, FOCUS)).toBeNull();
  });
});

describe('arrivingFilter', () => {
  it.each([
    { arrival: 1, coarse: 2.2, medium: 2.4 },
    { arrival: 0.45, coarse: 0, medium: 1.8 },
    { arrival: 0.08, coarse: 0, medium: 0 },
  ])(
    'should have a radius of $coarse and $medium when $arrival of the arrival is left',
    ({ arrival, coarse, medium }) => {
      expect(arrivingFilter(arrival)).toMatchObject({ coarse, medium: expect.closeTo(medium, 1) as number });
    },
  );
});

describe('createFilter', () => {
  it('should be closed over the whole head when the head starts to arrive', () => {
    const { filter } = createFilter().step(0.016, { arrival: 1, focus: FOCUS, pointer: null });

    expect(filter).toStrictEqual({ center: { x: 0, y: 0.1 }, coarse: 2.2, medium: 2.4 });
  });

  it('should be open when the visitor points at nothing', () => {
    const { filter, isMoving } = createFilter().step(1, { arrival: 0, focus: FOCUS, pointer: null });

    expect(filter).toStrictEqual({ center: { x: 0, y: 0 }, coarse: 0, medium: 0 });
    expect(isMoving).toBe(false);
  });

  it('should close around the mouse when it stays on the head', () => {
    const { filter } = createFilter().step(3, { arrival: 0, focus: FOCUS, pointer: { x: 1050, y: 300 } });

    expect(filter).toStrictEqual({
      center: { x: 0.25, y: 0.5 },
      coarse: expect.closeTo(0.26) as number,
      medium: expect.closeTo(0.5) as number,
    });
  });

  it('should go after the mouse when it moves over the head', () => {
    const tightening = createFilter();
    tightening.step(3, { arrival: 0, focus: FOCUS, pointer: { x: 1050, y: 300 } });

    const { filter } = tightening.step(0.05, { arrival: 0, focus: FOCUS, pointer: { x: 950, y: 300 } });

    expect(filter.center.x).toBeGreaterThan(-0.25);
    expect(filter.center.x).toBeLessThan(0.25);
  });

  it('should be opening when the mouse has just left the head', () => {
    const tightening = createFilter();
    tightening.step(3, { arrival: 0, focus: FOCUS, pointer: { x: 1050, y: 300 } });

    const { filter, isMoving } = tightening.step(0.1, { arrival: 0, focus: FOCUS, pointer: null });

    expect(filter.coarse).toBeGreaterThan(0);
    expect(isMoving).toBe(true);
  });

  it('should close where the mouse comes in when it was closed elsewhere before', () => {
    const tightening = createFilter();
    tightening.step(3, { arrival: 0, focus: FOCUS, pointer: { x: 1050, y: 300 } });
    tightening.step(3, { arrival: 0, focus: FOCUS, pointer: null });

    const { filter } = tightening.step(0.016, { arrival: 0, focus: FOCUS, pointer: { x: 900, y: 500 } });

    expect(filter.center).toStrictEqual({ x: -0.5, y: -0.5 });
  });
});
