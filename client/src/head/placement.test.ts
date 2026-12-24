import { describe, expect, it } from 'vitest';

import type { Size } from './placement.ts';

import { createPlacement, measureInCells, placeHead } from './placement.ts';

const PAGE = { height: 900, width: 1440 };
const PHONE = { height: 844, width: 390 };
const RIGHT = { canvasWidth: PAGE.width, height: 648, width: 600, x: 820, y: 126 };
const LEFT = { ...RIGHT, x: 20 };
const ABOVE = { canvasWidth: PHONE.width, height: 219, width: 180, x: 122, y: 28 };
const FRAME = 1 / 60;

type Stage = Parameters<ReturnType<typeof createPlacement>['step']>[1];

function play(placement: ReturnType<typeof createPlacement>, seconds: number, stage: Partial<Stage>) {
  const full = { canvas: PAGE, isCalm: false, slot: RIGHT, ...stage };
  let placed = placement.step(FRAME, full);
  for (let time = FRAME; time < seconds; time += FRAME) placed = placement.step(FRAME, full);
  return placed;
}

/** Where the head is for the room of a page that opens without a slot. */
function awayIn(canvas: Size) {
  const { focus } = play(createPlacement(), FRAME, { canvas, slot: null });
  return { focus, isMoving: false };
}

describe('placeHead', () => {
  it('fills the height of its slot, from the crown to the neck', () => {
    const { center, size } = placeHead(RIGHT, PAGE);

    expect(center.x).toBe(RIGHT.x + RIGHT.width / 2);
    expect(center.y - 0.47 * size).toBeCloseTo(RIGHT.y, 6);
    expect(center.y + 0.67 * size).toBeCloseTo(RIGHT.y + RIGHT.height, 6);
  });

  it('stays inside a narrow slot, even when it turns', () => {
    const { size } = placeHead({ ...RIGHT, width: 200 }, PAGE);

    expect(size * 0.86).toBeCloseTo(200 * 0.94, 6);
  });

  it('may lean over the edge on a phone, where the slot is narrow', () => {
    const slot = { height: 219, width: 120, x: 150, y: 28 };

    expect(placeHead(slot, PHONE).size).toBeGreaterThan(placeHead(slot, PAGE).size);
  });
});

describe('measureInCells', () => {
  it('keeps the size of the cells on the screen: smaller on a phone', () => {
    const focus = { center: { x: 0, y: 0 }, size: 400 };

    expect(measureInCells(focus, PAGE)).toBe(40);
    expect(measureInCells(focus, PHONE)).toBe(60);
  });

  it('stays even, and between its limits', () => {
    const counts = [10, 333, 415, 5000].map((size) => measureInCells({ center: { x: 0, y: 0 }, size }, PAGE));

    expect(counts).toStrictEqual([26, 34, 42, 96]);
  });
});

describe('the placement', () => {
  it('starts in its slot', () => {
    const { focus, isMoving } = createPlacement().step(FRAME, { canvas: PAGE, isCalm: false, slot: RIGHT });

    expect(focus).toStrictEqual(placeHead(RIGHT, PAGE));
    expect(isMoving).toBe(false);
  });

  it('glides when its slot moves', () => {
    const placement = createPlacement();
    play(placement, 1, { slot: RIGHT });
    const onTheWay = play(placement, 0.2, { slot: LEFT });

    expect(onTheWay.isMoving).toBe(true);
    expect(onTheWay.focus.center.x).toBeGreaterThan(placeHead(LEFT, PAGE).center.x);
    expect(onTheWay.focus.center.x).toBeLessThan(placeHead(RIGHT, PAGE).center.x);

    const arrived = play(placement, 3, { slot: LEFT });

    expect(arrived.isMoving).toBe(false);
    expect(arrived.focus.center.x).toBeCloseTo(placeHead(LEFT, PAGE).center.x, 0);
  });

  it('changes its number of cells once the slot has stood still', () => {
    const placement = createPlacement();
    const before = play(placement, 1, { slot: RIGHT }).heightInCells;
    let small = RIGHT;
    // a window that the visitor resizes for a second
    for (let i = 0; i < 60; i++) {
      small = { ...small, height: small.height - 4 };

      expect(placement.step(FRAME, { canvas: PAGE, isCalm: false, slot: small }).heightInCells).toBe(before);
    }

    expect(play(placement, 0.2, { slot: small }).heightInCells).toBe(before);
    expect(play(placement, 0.1, { slot: small }).heightInCells).toBe(measureInCells(placeHead(small, PAGE), PAGE));
  });

  it('leaves by the top without a slot, then comes back at once', () => {
    const placement = createPlacement();
    play(placement, 1, { slot: RIGHT });
    const leaving = play(placement, 0.1, { slot: null });

    expect(leaving.isMoving).toBe(true);
    expect(leaving.focus.center.y).toBeLessThan(placeHead(RIGHT, PAGE).center.y);

    const gone = play(placement, 3, { slot: null });

    expect(gone.isMoving).toBe(false);
    expect(gone.focus.center.y + gone.focus.size / 2).toBeLessThan(0);

    expect(play(placement, FRAME, { slot: LEFT }).focus).toStrictEqual(placeHead(LEFT, PAGE));
  });

  it('glides back when its slot returns while it is leaving', () => {
    const placement = createPlacement();
    play(placement, 1, { slot: RIGHT });
    const { focus: leaving } = play(placement, 0.1, { slot: null });
    const { focus } = play(placement, FRAME, { slot: RIGHT });

    expect(Math.abs(focus.center.y - leaving.center.y)).toBeLessThan(80);
    expect(focus.center.y).not.toBeCloseTo(placeHead(RIGHT, PAGE).center.y, 0);
  });

  it.each([
    { change: 'narrower', from: PAGE, slot: RIGHT, to: PHONE },
    { change: 'wider', from: PHONE, slot: ABOVE, to: PAGE },
  ])('is away at once from a $change canvas that gives it no slot', ({ from, slot, to }) => {
    const placement = createPlacement();
    play(placement, 1, { canvas: from, slot });
    play(placement, FRAME, { canvas: to, slot }); // the page has not measured itself again yet

    expect(play(placement, FRAME, { canvas: to, slot: null })).toMatchObject(awayIn(to));
  });

  it('forgets the place that it left when the canvas changes its width', () => {
    const placement = createPlacement();
    play(placement, 1, { slot: RIGHT });
    play(placement, 3, { slot: null });

    expect(play(placement, FRAME, { canvas: PHONE, slot: null })).toMatchObject(awayIn(PHONE));
  });

  it.each([
    { before: 'in its slot', slot: ABOVE },
    { before: 'away since the start', slot: null },
  ])('leaves the room as it is when a keyboard changes the height of the canvas, $before', ({ slot }) => {
    const placement = createPlacement();
    play(placement, 1, { canvas: PHONE, slot });
    const { focus } = play(placement, 3, { canvas: PHONE, slot: null });

    expect(play(placement, 1, { canvas: { ...PHONE, height: 470 }, slot: null }).focus).toStrictEqual(focus);
  });

  it.each([
    { canvases: [{ ...PHONE, height: 388 }], when: 'opens' },
    // the height above the keyboard in landscape lasts for a moment in portrait
    {
      canvases: [
        { height: 50, width: 844 },
        { ...PHONE, height: 50 },
        { ...PHONE, height: 388 },
      ],
      when: 'turns',
    },
  ])('has the room of the whole page once the keyboard closes, for a page that $when above it', ({ canvases }) => {
    const placement = createPlacement();
    for (const canvas of canvases) play(placement, 1, { canvas, slot: null });

    expect(play(placement, FRAME, { canvas: PHONE, slot: null })).toMatchObject(awayIn(PHONE));
  });

  it('jumps when it is calm', () => {
    const placement = createPlacement();
    play(placement, 1, { slot: RIGHT });

    expect(play(placement, FRAME, { isCalm: true, slot: LEFT })).toStrictEqual({
      focus: placeHead(LEFT, PAGE),
      heightInCells: measureInCells(placeHead(LEFT, PAGE), PAGE),
      isMoving: false,
    });
  });

  it('has a measure for the room before there is a slot', () => {
    const { focus, isMoving } = createPlacement().step(FRAME, { canvas: PHONE, isCalm: false, slot: null });

    expect(focus.size).toBeGreaterThan(100);
    expect(focus.center.y).toBe(-focus.size);
    expect(isMoving).toBe(false);
  });
});
