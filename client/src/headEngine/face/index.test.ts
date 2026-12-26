import { describe, expect, it } from 'vitest';

import { createFace } from '.';
import { HEAD_INPUT, plainPalette } from '../../../test/helpers/headInput';

const HEAD = { center: { x: 1100, y: 420 }, size: 500 };
const SITUATION = { head: HEAD, input: HEAD_INPUT, pointer: null };
const OFFLINE = { ...SITUATION, input: { ...HEAD_INPUT, activity: 'off' } } as const;
const STILL = { ...SITUATION, input: { ...HEAD_INPUT, isStill: true } };
const WITHOUT_SLOT = { ...SITUATION, input: { ...HEAD_INPUT, places: { ...HEAD_INPUT.places, slot: null } } };
const ON_THE_BROW = { isTouch: false, place: { x: 1100, y: 300 } };
const SPEECH = { id: 'a', isGreeting: false, text: 'a'.repeat(5000) };

describe('createFace', () => {
  describe('the arrival', () => {
    it.each([
      { absence: 0.5, seconds: 1.1 },
      { absence: 0, seconds: 2.2 },
    ])('should miss $absence of the head when $seconds s have passed', ({ absence, seconds }) => {
      expect(createFace(() => 0.5).step(seconds, SITUATION).absence).toBe(absence);
    });

    it('should be over at once when the visitor could not see it', () => {
      const face = createFace(() => 0.5);

      face.skipArrival();

      expect(face.step(0.016, SITUATION).absence).toBe(0);
    });

    it('should not start when the page has no place for the head', () => {
      expect(createFace(() => 0.5).step(3, WITHOUT_SLOT).absence).toBe(1);
    });
  });

  describe('a head without a connection', () => {
    it('should be gone when the connection was lost 1.1 s ago', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.016, SITUATION);

      expect(face.step(1.1, OFFLINE)).toMatchObject({ absence: 1, activity: 'off' });
    });

    it('should hang when the connection is lost', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.016, SITUATION);

      expect(face.step(1.1, OFFLINE).pose.pitch).toBeCloseTo(0.39);
    });

    it('should ask for no more frame when it is gone', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(1.1, OFFLINE);

      expect(face.step(0.6, OFFLINE).isMoving).toBe(false);
    });

    it('should be whole again when the connection came back 1.1 s ago', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(1.1, OFFLINE);

      expect(face.step(1.1, SITUATION).absence).toBe(0);
    });

    it('should show nothing when the page opens without a connection', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();

      expect(face.step(0.016, OFFLINE).absence).toBe(1);
    });

    it('should ask for another frame when its arrival is not over', () => {
      expect(createFace(() => 0.5).step(2.1, OFFLINE).isMoving).toBe(true);
    });
  });

  describe('the filter', () => {
    it.each([
      { input: { activity: 'idle' }, name: 'is idle' },
      { input: { activity: 'listening' }, name: 'listens' },
      { input: { activity: 'reading' }, name: 'waits for the reader' },
      { input: { activity: 'thinking' }, name: 'thinks' },
      { input: { speech: SPEECH }, name: 'speaks' },
    ] as const)('should close on the mouse when the head $name', ({ input }) => {
      const face = createFace(() => 0.5);
      face.skipArrival();

      const { filter } = face.step(3, { head: HEAD, input: { ...HEAD_INPUT, ...input }, pointer: ON_THE_BROW });

      expect(filter.coarse).toBeCloseTo(0.26);
    });

    it('should stay open when there is no head to hide', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();

      expect(face.step(3, { ...OFFLINE, pointer: ON_THE_BROW }).filter.coarse).toBe(0);
    });
  });

  describe('the gaze', () => {
    it('should turn to the mouse when it travels', () => {
      const pointer = { isTouch: false, place: { x: 1800, y: 420 } };
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.016, SITUATION);
      face.step(0.016, { ...SITUATION, pointer });

      expect(face.step(0.6, { ...SITUATION, pointer }).pose.yaw).toBeGreaterThan(0);
    });

    it('should stay on the visitor when a finger presses the page', () => {
      const pointer = { isTouch: true, place: { x: 1800, y: 420 } };
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.016, SITUATION);
      face.step(0.016, { ...SITUATION, pointer });

      expect(face.step(0.6, { ...SITUATION, pointer }).pose.yaw).toBeLessThan(-0.2);
    });
  });

  describe('a still face', () => {
    it('should be whole and at rest when the page opens', () => {
      const frame = createFace(() => 0.5).step(0.016, { ...STILL, pointer: ON_THE_BROW });

      expect(frame).toMatchObject({
        absence: 0,
        activity: 'idle',
        filter: { coarse: 0, medium: 0 },
        isMoving: false,
        isStill: true,
        jaw: 0,
        pose: { lift: 0, pitch: 0.09, roll: 0, yaw: -0.3 },
      });
    });

    it('should change its colors at once when the theme changes', () => {
      const face = createFace(() => 0.5);
      face.step(0.016, STILL);

      const { palette } = face.step(0.016, { ...STILL, input: { ...STILL.input, palette: plainPalette('#ffffff') } });

      expect(palette.head).toStrictEqual([1, 1, 1]);
    });

    it('should not arrive a second time when it moves again', () => {
      const face = createFace(() => 0.5);
      face.step(0.016, STILL);

      expect(face.step(0.016, SITUATION)).toMatchObject({ absence: 0, isMoving: true });
    });

    it('should move again when it was asleep before', () => {
      const face = createFace(() => 0.5);
      face.step(5, OFFLINE);
      face.step(0.016, STILL);

      expect(face.step(0.016, OFFLINE).isMoving).toBe(true);
    });

    it('should never say a text when it came before it moves again', () => {
      const face = createFace(() => 0.5);
      face.step(0.016, { ...STILL, input: { ...STILL.input, speech: SPEECH } });

      expect(face.step(0.016, { ...SITUATION, input: { ...HEAD_INPUT, speech: SPEECH } }).activity).toBe('idle');
    });
  });

  describe('a face without a place', () => {
    it('should ask for no more frame when its colors stay the same', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.016, SITUATION);

      expect(face.step(0.016, WITHOUT_SLOT).isMoving).toBe(false);
    });

    it('should go on when its colors are changing', () => {
      const white = { ...WITHOUT_SLOT.input, palette: plainPalette('#ffffff') };
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.016, SITUATION);

      expect(face.step(0.016, { ...WITHOUT_SLOT, input: white }).isMoving).toBe(true);
    });
  });
});
