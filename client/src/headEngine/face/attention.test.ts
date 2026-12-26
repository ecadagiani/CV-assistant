/**
 * The head faces the visitor at a yaw of -0.3 rad and a pitch of 0.09. From there, its neck turns it by 0.6 at most on
 * each side, and by 0.42 at most downward.
 */
import { describe, expect, it } from 'vitest';

import { createAttention, lookUntil } from './attention';

/** With this chance, the head faces its subject without leaning, 95 ms after it noticed it. */
const HALF = () => 0.5;
/** The visitor writes on the left of the head and reads on its right, 45° away on each side. */
const SITUATION = {
  head: { center: { x: 1100, y: 420 }, size: 500 },
  places: { caret: { x: 400, y: 420 }, slot: null, text: { x: 1800, y: 420 } },
  pointer: null,
};

describe('lookUntil', () => {
  it.each([
    { movedAt: 12, until: 12.7 },
    { movedAt: 13.4, until: 14.1 },
    { movedAt: 13.5, until: 11 }, // 3.5 s after it started, a move no longer makes it last
  ])('should end at $until s when the mouse moves at $movedAt s in a look from 10 to 11 s', ({ movedAt, until }) => {
    expect(lookUntil({ since: 10, until: 11 }, movedAt)).toBeCloseTo(until);
  });
});

describe('createAttention', () => {
  it('should face the visitor when nothing happens', () => {
    const { neck } = createAttention(HALF).step(1, { ...SITUATION, occupation: 'idle' });

    expect(neck).toStrictEqual({ pitch: 0.09, roll: 0, yaw: -0.3 });
  });

  it('should not turn yet when something has just happened', () => {
    const { neck } = createAttention(HALF).step(0.05, { ...SITUATION, occupation: 'listening' });

    expect(neck.yaw).toBe(-0.3);
  });

  it('should look where the visitor writes when it listens', () => {
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'listening' });

    const { neck } = attention.step(1.8, { ...SITUATION, occupation: 'listening' });

    expect(neck.yaw).toBeLessThan(-0.8);
  });

  it('should look at the text when the visitor reads', () => {
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'reading' });

    const { neck } = attention.step(1.8, { ...SITUATION, occupation: 'reading' });

    expect(neck.yaw).toBeGreaterThan(0.2);
  });

  it('should tilt its head when it listens', () => {
    const places = { ...SITUATION.places, caret: { x: 1100, y: 420 } };
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'listening', places });

    const { neck } = attention.step(1.8, { ...SITUATION, occupation: 'listening', places });

    expect(neck.roll).toBeCloseTo(0.05);
  });

  it('should tilt its head the other way when it turns to the text', () => {
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'reading' });

    const { neck } = attention.step(1.8, { ...SITUATION, occupation: 'reading' });

    expect(neck.roll).toBeCloseTo(-0.07);
  });

  // 0.07 beside the visitor, and a quarter of that when it speaks
  it.each([
    { occupation: 'thinking', yaw: -0.23 },
    { occupation: 'speaking', yaw: -0.2825 },
  ] as const)(
    'should face the visitor a little sideways, at $yaw rad, when it is $occupation',
    ({ occupation, yaw }) => {
      const attention = createAttention(() => 1);
      attention.step(0.016, { ...SITUATION, occupation });

      const { neck } = attention.step(2, { ...SITUATION, occupation });

      expect(neck.yaw).toBeCloseTo(yaw);
    },
  );

  it('should look up when it has thought for three seconds', () => {
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'thinking' });
    attention.step(3, { ...SITUATION, occupation: 'thinking' });

    const { neck } = attention.step(1, { ...SITUATION, occupation: 'thinking' });

    expect(neck.pitch).toBeLessThan(-0.1);
  });

  it('should keep looking at the visitor when the answer comes within two seconds', () => {
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'thinking' });

    const { neck } = attention.step(2, { ...SITUATION, occupation: 'thinking' });

    expect(neck).toMatchObject({ pitch: 0.09, yaw: -0.3 });
  });

  it('should not turn further than its neck allows when the visitor writes far away', () => {
    const places = { ...SITUATION.places, caret: { x: -9000, y: 9000 } };
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'listening', places });

    const { neck } = attention.step(1.8, { ...SITUATION, occupation: 'listening', places });

    expect(neck.yaw).toBeCloseTo(-0.9, 1);
    expect(neck.pitch).toBeCloseTo(0.51, 1);
  });

  it('should come back to the visitor when nothing holds its attention', () => {
    const attention = createAttention(HALF);
    attention.step(0.016, { ...SITUATION, occupation: 'listening' });
    attention.step(1.8, { ...SITUATION, occupation: 'listening' });

    const { neck } = attention.step(3, { ...SITUATION, occupation: null });

    expect(neck.yaw).toBeCloseTo(-0.3, 1);
  });

  describe('angleLeft', () => {
    it('should be null when the head has not reacted yet to what it says', () => {
      const { angleLeft } = createAttention(HALF).step(0.016, { ...SITUATION, occupation: 'speaking' });

      expect(angleLeft).toBeNull();
    });

    it('should be wide when the head has just started to turn to the visitor', () => {
      const attention = createAttention(HALF);
      attention.step(0.016, { ...SITUATION, occupation: 'listening' });
      attention.step(1.8, { ...SITUATION, occupation: 'listening' });
      attention.step(0.016, { ...SITUATION, occupation: 'speaking' });

      const { angleLeft } = attention.step(0.1, { ...SITUATION, occupation: 'speaking' });

      expect(angleLeft).toBeGreaterThan(0.4);
    });

    it('should be almost nothing when the head has turned to the visitor for two seconds', () => {
      const attention = createAttention(HALF);
      attention.step(0.016, { ...SITUATION, occupation: 'listening' });
      attention.step(1.8, { ...SITUATION, occupation: 'listening' });
      attention.step(0.016, { ...SITUATION, occupation: 'speaking' });

      const { angleLeft } = attention.step(2, { ...SITUATION, occupation: 'speaking' });

      expect(angleLeft).toBeLessThan(0.01);
    });
  });

  /** With `HALF`, the head looks at the mouse for 1.4 s, then leaves it alone for 1.7 s, as after a new occupation. */
  describe('a mouse that travels', () => {
    it('should be followed when the head is idle', () => {
      const attention = createAttention(HALF);
      attention.step(0.016, { ...SITUATION, occupation: 'idle' });
      attention.step(0.016, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } });

      const { neck } = attention.step(0.6, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } });

      expect(neck.yaw).toBeGreaterThan(0);
    });

    it('should be followed for longer when it moves again', () => {
      const attention = createAttention(HALF);
      attention.step(0.016, { ...SITUATION, occupation: 'idle' });
      attention.step(0.016, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } });
      attention.step(1.3, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } });
      // without this move, the look would end 0.1 s later, and the head would turn back to the visitor
      attention.step(0.016, { ...SITUATION, occupation: 'idle', pointer: { x: 1900, y: 420 } });
      attention.step(0.3, { ...SITUATION, occupation: 'idle', pointer: { x: 1900, y: 420 } });

      const { neck } = attention.step(0.3, { ...SITUATION, occupation: 'idle', pointer: { x: 1900, y: 420 } });

      expect(neck.yaw).toBeCloseTo(0.3, 1);
    });

    it('should be left alone when the head has just looked at it', () => {
      const attention = createAttention(HALF);
      attention.step(0.016, { ...SITUATION, occupation: 'idle' });
      attention.step(0.016, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } });
      attention.step(2, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } }); // the look is over
      attention.step(0.016, { ...SITUATION, occupation: 'idle', pointer: { x: 400, y: 420 } });

      const { neck } = attention.step(1, { ...SITUATION, occupation: 'idle', pointer: { x: 400, y: 420 } });

      expect(neck.yaw).toBeCloseTo(-0.3, 1);
    });

    it('should be ignored when the head speaks', () => {
      const attention = createAttention(HALF);
      attention.step(0.016, { ...SITUATION, occupation: 'speaking' });
      attention.step(3, { ...SITUATION, occupation: 'speaking' });
      attention.step(0.016, { ...SITUATION, occupation: 'speaking', pointer: { x: 1800, y: 420 } });

      const { neck } = attention.step(0.6, { ...SITUATION, occupation: 'speaking', pointer: { x: 1800, y: 420 } });

      expect(neck.yaw).toBe(-0.3);
    });

    it('should be left alone when the head has just spoken', () => {
      const attention = createAttention(HALF);
      attention.step(0.016, { ...SITUATION, occupation: 'speaking' });
      attention.step(0.016, { ...SITUATION, occupation: 'idle' });
      attention.step(0.016, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } });

      const { neck } = attention.step(0.6, { ...SITUATION, occupation: 'idle', pointer: { x: 1800, y: 420 } });

      expect(neck.yaw).toBe(-0.3);
    });
  });
});
