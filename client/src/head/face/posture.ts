import type { Angles } from '../math';

import { atRest, clamp, follow, smooth } from '../math';
import { VISITOR } from '../viewpoint';

export type Pose = {
  /** How far the head floats above its place, in halves of its height. */
  lift: number;
} & Angles;

type Posture = {
  isMoving: boolean;
  /** It nods to a question. */
  isNodding: boolean;
  pose: Pose;
  /** The share of the cells that switch on in the accent color. */
  sparkle: number;
};

/** Straight at the visitor. */
export const STILL_POSE: Pose = { ...VISITOR, lift: 0, roll: 0 };

/** Without a connection the head hangs. */
const HANGING = { lift: -0.05, pitch: 0.3 };
/** It nods when it receives a question: an angle, and a time in seconds. */
const NOD = { angle: 0.11, time: 0.62 };
/** A few cells light up when the head turns fast: from a share of the full speed, in radians per second. */
const SPARKLE = { from: 0.15, fullSpeed: 0.45, most: 0.015, stiffness: 9 };
const STANDSTILL = 1e-4;

type PostureStage = {
  /** From 0 to 1: a head that is not there does not float. */
  absence: number;
  isThinking: boolean;
  /** Where the neck turns it. */
  neck: Angles;
  /** From 0 to 1. */
  talking: number;
  time: number;
  /** The opening of the mouth, which the head goes along with. */
  voiceNod: number;
};

const wave = (size: number, speed: number, time: number, phase = 0): number => size * Math.sin(time * speed + phase);

/** Adds the small movements that keep the head alive to the turns of its neck. Their periods never meet. */
export function createPosture() {
  let previous: null | Pose = null;
  let wasThinking = false;
  let nodTime = Infinity;
  let speed = atRest(0);

  return {
    step: (dt: number, { absence, isThinking, neck, talking, time, voiceNod }: PostureStage): Posture => {
      nodTime += dt;
      if (isThinking && !wasThinking && nodTime >= NOD.time) nodTime = dt;
      wasThinking = isThinking;
      const isNodding = nodTime < NOD.time;
      // squared, it starts and ends without a jolt
      const nod = isNodding ? NOD.angle * Math.sin((Math.PI * nodTime) / NOD.time) ** 2 : 0;
      const presence = 1 - absence;
      const pose = {
        lift: presence * wave(0.034, 0.71, time) + absence * HANGING.lift,
        pitch:
          neck.pitch +
          presence * (wave(0.02, 0.53, time, 2) + nod) +
          absence * HANGING.pitch +
          talking * (0.045 * (voiceNod - 0.25) + wave(0.014, 2.3, time)),
        roll: neck.roll + presence * wave(0.014, 0.37, time, 4),
        yaw:
          neck.yaw +
          presence * (wave(0.04, 0.43, time) + wave(0.018, 0.97, time, 1)) +
          talking * wave(0.02, 1.7, time, 0.6),
      };
      const from = previous ?? pose;
      previous = pose;
      const turned =
        Math.abs(pose.yaw - from.yaw) + Math.abs(pose.pitch - from.pitch) + Math.abs(pose.roll - from.roll);
      speed = follow(speed, clamp(turned / dt / SPARKLE.fullSpeed, 0, 1), SPARKLE.stiffness, dt);
      return {
        isMoving: turned / dt > STANDSTILL,
        isNodding,
        pose,
        sparkle: SPARKLE.most * smooth((speed.value - SPARKLE.from) / (1 - SPARKLE.from)),
      };
    },
  };
}
