import type { Angles } from '../math';

import { atRest, follow } from '../math';
import { FACING_VISITOR } from '../viewpoint';

/** How fast the neck takes a new direction: it starts gently, even in the middle of another turn. */
const EASE = 13;
const TILT_STIFFNESS = 3;

/** Where it turns, and how fast. */
export type NeckGoal = { stiffness: number } & Angles;

/** One angle that goes to its goal, gently at both ends. */
function createAxis(start: number) {
  let aim = atRest(start);
  let angle = atRest(start);
  return (dt: number, goal: number, stiffness: number): number => {
    aim = follow(aim, goal, EASE, dt);
    angle = follow(angle, aim.value, stiffness, dt);
    return angle.value;
  };
}

/** Turns the head toward a goal that can change at any time, without a jolt. */
export function createNeck() {
  const pitch = createAxis(FACING_VISITOR.pitch);
  const roll = createAxis(0);
  const yaw = createAxis(FACING_VISITOR.yaw);
  let stiffness = atRest(TILT_STIFFNESS);

  return {
    step: (dt: number, goal: NeckGoal): Angles => {
      stiffness = follow(stiffness, goal.stiffness, EASE, dt);
      return {
        pitch: pitch(dt, goal.pitch, stiffness.value),
        roll: roll(dt, goal.roll, TILT_STIFFNESS),
        yaw: yaw(dt, goal.yaw, stiffness.value),
      };
    },
  };
}
