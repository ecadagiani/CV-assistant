import { describe, expect, it } from 'vitest';

import { createPlacement, measureInCells, placeHead } from './placement';

const PAGE = { height: 900, width: 1440 };
const PHONE = { height: 844, width: 390 };
/** The head is 500 pixels tall in the slot of the page, and 150 in the slot of the phone. */
const SLOT = { canvasWidth: 1440, height: 570, width: 600, x: 800, y: 100 };
const PHONE_SLOT = { canvasWidth: 390, height: 171, width: 300, x: 45, y: 0 };

describe('placeHead', () => {
  it('should fill the height of the slot when it is wide', () => {
    const { center, size } = placeHead({ height: 570, width: 600, x: 800, y: 100 }, PAGE);

    expect(size).toBeCloseTo(500);
    expect(center.x).toBe(1100);
    expect(center.y).toBeCloseTo(335);
  });

  it.each([
    { canvas: PAGE, place: 'a page', width: 86 },
    { canvas: PHONE, place: 'a phone, where it may lean over the edge', width: 74 },
  ])('should be 94 pixels tall when the slot is $width pixels wide on $place', ({ canvas, width }) => {
    expect(placeHead({ height: 570, width, x: 0, y: 0 }, canvas).size).toBeCloseTo(94);
  });
});

describe('measureInCells', () => {
  it.each([
    { canvas: PAGE, cells: 40, size: 400 },
    { canvas: PAGE, cells: 34, size: 333 },
    { canvas: PAGE, cells: 26, size: 10 },
    { canvas: PAGE, cells: 96, size: 5000 },
    { canvas: PHONE, cells: 60, size: 400 },
  ])(
    'should count $cells cells when the head is $size pixels tall on a canvas $canvas.width wide',
    ({ canvas, cells, size }) => {
      expect(measureInCells({ center: { x: 0, y: 0 }, size }, canvas)).toBe(cells);
    },
  );
});

describe('createPlacement', () => {
  it('should stand in its slot at once when the page opens', () => {
    const placement = createPlacement();

    const { head, heightInCells, isMoving } = placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });

    expect(head.center.x).toBe(1100);
    expect(heightInCells).toBe(50);
    expect(isMoving).toBe(false);
  });

  it('should be on its way when the slot moved 0.3 s ago', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: { ...SLOT, x: 0 } });

    const { head, isMoving } = placement.step(0.3, { canvas: PAGE, isStill: false, slot: { ...SLOT, x: 0 } });

    expect(head.center.x).toBeGreaterThan(300);
    expect(head.center.x).toBeLessThan(1100);
    expect(isMoving).toBe(true);
  });

  it('should have arrived when the slot moved three seconds ago', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: { ...SLOT, x: 0 } });

    const { head, isMoving } = placement.step(3, { canvas: PAGE, isStill: false, slot: { ...SLOT, x: 0 } });

    expect(head.center.x).toBeCloseTo(300);
    expect(isMoving).toBe(false);
  });

  it('should jump to its slot when the face is still', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: true, slot: SLOT });

    const { head, isMoving } = placement.step(0.016, { canvas: PAGE, isStill: true, slot: { ...SLOT, x: 0 } });

    expect(head.center.x).toBe(300);
    expect(isMoving).toBe(false);
  });

  it.each([
    { cells: 50, seconds: 0.25 },
    { cells: 30, seconds: 0.27 },
  ])('should have $cells cells when its slot became smaller $seconds s ago', ({ cells, seconds }) => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: { ...SLOT, height: 342 } });

    const { heightInCells } = placement.step(seconds, {
      canvas: PAGE,
      isStill: false,
      slot: { ...SLOT, height: 342 },
    });

    expect(heightInCells).toBe(cells);
  });

  it('should ask for more frames when its cells have yet to change', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });

    const { heightInCells, isMoving } = placement.step(3, {
      canvas: PAGE,
      isStill: false,
      slot: { ...SLOT, height: 342 },
    });

    expect(heightInCells).toBe(50);
    expect(isMoving).toBe(true);
  });

  it('should leave by the top when it loses its slot', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });

    const { head, isMoving } = placement.step(3, { canvas: PAGE, isStill: false, slot: null });

    expect(head.center.y).toBeCloseTo(-500);
    expect(isMoving).toBe(false);
  });

  it('should stay exactly where it is when it is out of sight', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });
    const { head: outOfSight } = placement.step(3, { canvas: PAGE, isStill: false, slot: null });

    const { head } = placement.step(0.016, { canvas: PAGE, isStill: false, slot: null });

    expect(head).toStrictEqual(outOfSight);
  });

  it('should be in its slot at once when it comes back from out of sight', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });
    placement.step(3, { canvas: PAGE, isStill: false, slot: null });

    const { head } = placement.step(0.016, { canvas: PAGE, isStill: false, slot: { ...SLOT, x: 0 } });

    expect(head.center).toStrictEqual({ x: 300, y: expect.closeTo(335) as number });
  });

  it('should glide back when its slot returns before it is out of sight', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });
    placement.step(0.3, { canvas: PAGE, isStill: false, slot: null });

    const { head, isMoving } = placement.step(0.016, { canvas: PAGE, isStill: false, slot: SLOT });

    expect(head.center.y).toBeLessThan(300);
    expect(isMoving).toBe(true);
  });

  // without a slot, the room is made for a head 210 pixels tall in the middle of the canvas
  it.each([
    { canvas: PHONE, from: PAGE, slot: SLOT, x: 195 },
    { canvas: PAGE, from: PHONE, slot: PHONE_SLOT, x: 720 },
  ])('should be away at once when the canvas goes from $from.width to $canvas.width', ({ canvas, from, slot, x }) => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: from, isStill: false, slot });
    placement.step(0.016, { canvas, isStill: false, slot }); // the page has not measured itself again yet

    const { head, isMoving } = placement.step(0.016, { canvas, isStill: false, slot: null });

    expect(head.center).toStrictEqual({ x, y: expect.closeTo(-210.5, 1) as number });
    expect(isMoving).toBe(false);
  });

  it('should keep the size of its last slot when a keyboard makes the canvas shorter', () => {
    const placement = createPlacement();
    placement.step(0.016, { canvas: PHONE, isStill: false, slot: PHONE_SLOT });
    placement.step(3, { canvas: PHONE, isStill: false, slot: null });

    const { head } = placement.step(0.016, { canvas: { height: 470, width: 390 }, isStill: false, slot: null });

    expect(head.size).toBeCloseTo(150);
  });

  it('should have its usual size when the page opens without a slot above a keyboard', () => {
    const placement = createPlacement();

    const { head } = placement.step(0.016, { canvas: { height: 50, width: 390 }, isStill: false, slot: null });

    expect(head.size).toBeCloseTo(210.5, 1);
  });
});
