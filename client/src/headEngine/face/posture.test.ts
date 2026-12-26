import { describe, expect, it } from 'vitest';

import { createPosture, nodAt } from './posture';

const SITUATION = {
  absence: 0,
  isThinking: false,
  mouthEcho: 0,
  neck: { pitch: 0, roll: 0, yaw: 0 },
  talking: 0,
  time: 0,
};

describe('nodAt', () => {
  it.each([
    { angle: 0, seconds: 0 },
    { angle: 0.055, seconds: 0.155 },
    { angle: 0.11, seconds: 0.31 },
    { angle: 0, seconds: 0.62 },
  ])('should bend the head by $angle rad when it started to nod $seconds s ago', ({ angle, seconds }) => {
    expect(nodAt(seconds)).toBeCloseTo(angle);
  });
});

describe('createPosture', () => {
  it.each([
    { absence: 0, isMoving: true, place: 'on the page' },
    { absence: 1, isMoving: false, place: 'gone' },
  ])('should float ($isMoving) when the head is $place', ({ absence, isMoving }) => {
    const posture = createPosture();
    posture.step(0.1, { ...SITUATION, absence });

    expect(posture.step(0.1, { ...SITUATION, absence, time: 0.1 }).isMoving).toBe(isMoving);
  });

  it('should nod when a question arrives', () => {
    expect(createPosture().step(0.1, { ...SITUATION, isThinking: true }).isNodding).toBe(true);
  });

  it('should nod once when the head goes on thinking', () => {
    const posture = createPosture();
    posture.step(0.1, { ...SITUATION, isThinking: true });

    expect(posture.step(0.6, { ...SITUATION, isThinking: true }).isNodding).toBe(false);
  });

  it('should nod once when another question comes during the nod', () => {
    const posture = createPosture();
    posture.step(0.1, { ...SITUATION, isThinking: true });
    posture.step(0.2, SITUATION);
    posture.step(0.1, { ...SITUATION, isThinking: true });

    expect(posture.step(0.3, { ...SITUATION, isThinking: true }).isNodding).toBe(false);
  });

  it('should light no cell up when the head hardly turns', () => {
    const posture = createPosture();
    posture.step(0.1, SITUATION);

    expect(posture.step(1, { ...SITUATION, neck: { pitch: 0, roll: 0, yaw: 0.05 } }).sparkle).toBe(0);
  });

  it('should light 1.5 % of the cells up when the head turns at full speed', () => {
    const posture = createPosture();
    posture.step(0.1, SITUATION);

    expect(posture.step(1, { ...SITUATION, neck: { pitch: 0, roll: 0, yaw: 1 } }).sparkle).toBeCloseTo(0.015);
  });
});
