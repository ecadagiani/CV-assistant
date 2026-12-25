import type { Angles } from '../math';

import { atRest, clamp, follow, smooth } from '../math';
import { FACING_VISITOR } from '../viewpoint';

export type Pose = {
  /** How far the head floats above its place, in halves of its height. */
  lift: number;
} & Angles;

export const STILL_POSE: Pose = { ...FACING_VISITOR, lift: 0, roll: 0 };

type PostureStage = {
  /** From 0 to 1: a head that is not there does not float. */
  absence: number;
  isThinking: boolean;
  /** The opening of the mouth, a little late: the head nods along with it. */
  mouthEcho: number;
  /** Where the neck turns the head. */
  neck: Angles;
  /** From 0 to 1. */
  talking: number;
  time: number;
};

type Posture = {
  isMoving: boolean;
  /** The head nods to a question. */
  isNodding: boolean;
  pose: Pose;
  /** The share of the cells that switch on in the accent color. */
  sparkle: number;
};

/** Without a connection the head hangs. */
const HANGING = { lift: -0.05, pitch: 0.3 };
/** The nod to a question: an angle, and a time in seconds. */
const NOD = { angle: 0.11, time: 0.62 };
/** A few cells light up when the head turns faster than the share `from` of `fullSpeed`, in radians per second. */
const SPARKLE = { from: 0.15, fullSpeed: 0.45, most: 0.015, stiffness: 9 };
/** In radians per second. */
const STANDSTILL = 1e-4;

const wave = (size: number, speed: number, time: number, phase = 0): number => size * Math.sin(time * speed + phase);

/** Squared, the sine starts and ends without a jolt. */
export const nodAt = (seconds: number): number =>
  seconds < NOD.time ? NOD.angle * Math.sin((Math.PI * seconds) / NOD.time) ** 2 : 0;

/** Adds to the turns of the neck what keeps a head alive: slow waves whose periods never meet, a nod, the voice. */
function poseOf({ absence, mouthEcho, neck, talking, time }: PostureStage, nod: number): Pose {
  const presence = 1 - absence;
  return {
    lift: presence * wave(0.034, 0.71, time) + absence * HANGING.lift,
    pitch:
      neck.pitch +
      presence * (wave(0.02, 0.53, time, 2) + nod) +
      absence * HANGING.pitch +
      talking * (0.045 * (mouthEcho - 0.25) + wave(0.014, 2.3, time)),
    roll: neck.roll + presence * wave(0.014, 0.37, time, 4),
    yaw:
      neck.yaw +
      presence * (wave(0.04, 0.43, time) + wave(0.018, 0.97, time, 1)) +
      talking * wave(0.02, 1.7, time, 0.6),
  };
}

const angleBetween = (a: Angles, b: Angles): number =>
  Math.abs(b.yaw - a.yaw) + Math.abs(b.pitch - a.pitch) + Math.abs(b.roll - a.roll);

export function createPosture() {
  let previous: null | Pose = null;
  let wasThinking = false;
  let nodTime = Infinity;
  let agitation = atRest(0);

  return {
    step: (dt: number, stage: PostureStage): Posture => {
      nodTime += dt;
      const isNewQuestion = stage.isThinking && !wasThinking;
      if (isNewQuestion && nodTime >= NOD.time) nodTime = dt;
      wasThinking = stage.isThinking;

      const pose = poseOf(stage, nodAt(nodTime));
      const speed = angleBetween(previous ?? pose, pose) / dt;
      previous = pose;
      agitation = follow(agitation, clamp(speed / SPARKLE.fullSpeed, 0, 1), SPARKLE.stiffness, dt);
      return {
        isMoving: speed > STANDSTILL,
        isNodding: nodTime < NOD.time,
        pose,
        sparkle: SPARKLE.most * smooth((agitation.value - SPARKLE.from) / (1 - SPARKLE.from)),
      };
    },
  };
}
