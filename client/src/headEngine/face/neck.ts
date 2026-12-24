import type { Angles } from '../math';

import { atRest, follow } from '../math';
import { VISITOR } from '../viewpoint';

/** How fast the neck takes a new direction: it leaves without a jolt, even in the middle of another turn. */
const EASE = 13;
const TILT_STIFFNESS = 3;

/** Where it turns, and how fast. */
type Goal = { stiffness: number } & Angles;

/** One angle that goes to its goal, slowly at both ends. */
function createAxis(start: number) {
  let aim = atRest(start);
  let angle = atRest(start);
  return (dt: number, goal: number, stiffness: number): number => {
    aim = follow(aim, goal, EASE, dt);
    angle = follow(angle, aim.value, stiffness, dt);
    return angle.value;
  };
}

/** Turns the head where its attention goes. A new goal can come at any time: the speed never changes at once. */
export function createNeck() {
  const pitch = createAxis(VISITOR.pitch);
  const roll = createAxis(0);
  const yaw = createAxis(VISITOR.yaw);
  let stiffness = atRest(TILT_STIFFNESS);
  return (dt: number, goal: Goal): Angles => {
    stiffness = follow(stiffness, goal.stiffness, EASE, dt);
    return {
      pitch: pitch(dt, goal.pitch, stiffness.value),
      roll: roll(dt, goal.roll, TILT_STIFFNESS),
      yaw: yaw(dt, goal.yaw, stiffness.value),
    };
  };
}
