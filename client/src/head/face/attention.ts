/** The head chooses by itself what it looks at: the page only says what is going on, and where things are. */
import type { Angles } from '../math.ts';
import type { Focus } from '../placement.ts';
import type { HeadPlaces, Point } from '../types.ts';
import type { Look, Occupation, Range } from './looks.ts';

import { atRest, clamp, follow } from '../math.ts';
import { VISITOR } from '../viewpoint.ts';
import { FIRST_LOOKS, NEXT_LOOKS, NOWHERE, POINTER_LOOK } from './looks.ts';
import { createMouseWatch } from './mouseWatch.ts';

type Direction = Omit<Angles, 'roll'>;

export type AttentionStage = {
  focus: Focus;
  /** Null: nothing holds its attention, it faces the visitor. */
  occupation: null | Occupation;
  places: HeadPlaces;
  /** Where the mouse is; null out of the page. */
  pointer: null | Point;
};

export type Attention = {
  /** The angle that is left before it faces the visitor to speak; null until it starts to turn to them. */
  angleLeft: null | number;
  neck: Angles;
};

/** The first look at the visitor lasts for this time, in seconds: the head has just arrived. */
const ARRIVAL_LOOK = 1.5;
/** The neck starts to turn a little after the attention has moved, in seconds. */
const REACTION = [0.05, 0.14] as const;
/** It never faces its subject quite straight: at most these angles beside it. */
const LEAN = { pitch: 0.035, roll: 0.05, yaw: 0.07 };
/** When it speaks, it stands four times straighter. */
const SPEAKING_LEAN = 0.25;
/** As far as the neck turns from the visitor. */
const NECK_LIMITS = { down: 0.42, side: 0.6, up: 0.32 };
/** The things of the page are on the screen, and the head is behind it, by this many times its height. */
const DEPTH = 1.4;
/** It tilts while it listens, and when it turns. */
const TILT = { listening: 0.05, turning: -0.1 };
const TILT_STIFFNESS = 3;
/** The probability to look back at the visitor after any other look. */
const BACK_TO_VISITOR = 0.72;

/** A mouse that moves is followed: each move makes the look last this much longer, until the look is this old. */
const MOUSE_LOOK = { afterMove: 0.7, lastMoveAt: 3.5 };
/** Then the head has better to do for a while. */
const MOUSE_REST: Range = [1.2, 2.2];

function stiffnessOf(occupation: null | Occupation, { subject }: Look): number {
  if (occupation === 'speaking') return 6.5;
  if (subject === 'visitor') return 3.6;
  return subject === 'pointer' ? 4.6 : 3.8;
}

function directionTo({ x, y }: Point, { center, size }: Focus): Direction {
  return { pitch: Math.atan((y - center.y) / (DEPTH * size)), yaw: Math.atan((x - center.x) / (DEPTH * size)) };
}

/** A look that has started, with the times when the neck follows and when it ends. */
type Gaze = {
  lean: Angles;
  look: Look;
  /** Where it looks, when it looks at nothing. */
  nowhere: Direction;
  since: number;
  turnsAt: number;
  until: number;
};

const FACING_THE_VISITOR: Gaze = {
  lean: { pitch: 0, roll: 0, yaw: 0 },
  look: FIRST_LOOKS.idle,
  nowhere: { pitch: 0, yaw: 0 },
  since: 0,
  turnsAt: 0,
  until: ARRIVAL_LOOK,
};

/** Picks one of the looks at random, each with its weight. */
function pickLook(looks: readonly (readonly [weight: number, look: Look])[], random: () => number): Look | undefined {
  let left = random() * looks.reduce((total, [weight]) => total + weight, 0);
  return looks.find(([weight]) => (left -= weight) <= 0)?.[1];
}

export function createAttention(random: () => number) {
  const mouse = createMouseWatch();
  let time = 0;
  let occupation: Occupation = 'idle';
  let gaze = FACING_THE_VISITOR;
  let yaw = atRest(VISITOR.yaw);
  let pitch = atRest(VISITOR.pitch);
  let roll = atRest(0);
  let goal: Angles = { ...VISITOR, roll: 0 };

  const between = ([low, high]: Range): number => low + random() * (high - low);

  function lookAt(look: Look) {
    const stay = between(look.stay);
    const turnsAt = time + between(REACTION);
    const looseness = occupation === 'speaking' ? SPEAKING_LEAN : 1;
    const lean = {
      pitch: between([-LEAN.pitch, LEAN.pitch]) * looseness,
      roll: between([-LEAN.roll, LEAN.roll]),
      yaw: between([-LEAN.yaw, LEAN.yaw]) * looseness,
    };
    const range = NOWHERE[look.subject];
    const nowhere = range
      ? { pitch: between(range.pitch), yaw: between(range.yaw) * (random() < 0.5 ? -1 : 1) }
      : { pitch: 0, yaw: 0 };
    gaze = { lean, look, nowhere, since: time, turnsAt, until: time + stay };
    goal = { pitch: pitch.value, roll: roll.value, yaw: yaw.value }; // it holds still until it turns
  }

  function nextLook(current: Occupation): Look {
    const looks = NEXT_LOOKS[current];
    const { subject } = gaze.look;
    const visitor = looks.find(([, look]) => look.subject === 'visitor')?.[1] ?? FIRST_LOOKS.idle;
    const isFree = subject === 'visitor' || current === 'thinking' || random() > BACK_TO_VISITOR;
    const others = looks.filter(([, look]) => look.subject !== subject);
    return isFree ? (pickLook(others, random) ?? visitor) : visitor;
  }

  /** Changes what it looks at when something happens, or when it has looked long enough. */
  function choose(next: null | Occupation, headSize: number) {
    if (next === null) {
      occupation = 'idle';
      gaze = { ...FACING_THE_VISITOR, until: time + ARRIVAL_LOOK };
      return;
    }
    if (next !== occupation) {
      occupation = next;
      lookAt(FIRST_LOOKS[next]);
      return;
    }

    const isOnMouse = gaze.look.subject === 'pointer';
    if (next === 'idle' && isOnMouse && mouse.isMoving(time) && time - gaze.since < MOUSE_LOOK.lastMoveAt) {
      gaze = { ...gaze, until: Math.max(gaze.until, time + MOUSE_LOOK.afterMove) };
    }
    if (next === 'idle' && !isOnMouse && mouse.catchesEye(time, headSize)) {
      mouse.see();
      lookAt(POINTER_LOOK);
    } else if (time >= gaze.until) {
      if (isOnMouse) mouse.leave(time + between(MOUSE_REST));
      lookAt(nextLook(next));
    }
  }

  function direction(places: HeadPlaces, focus: Focus): Direction {
    const { subject } = gaze.look;
    if (subject === 'caret' || subject === 'text') return directionTo(places[subject], focus);
    const mousePlace = mouse.place();
    if (subject === 'pointer' && mousePlace) return directionTo(mousePlace, focus);
    return gaze.nowhere;
  }

  return {
    step: (dt: number, { focus, occupation: next, places, pointer }: AttentionStage): Attention => {
      mouse.follow(pointer, time);
      time += dt;
      choose(next, focus.size);

      const { lean, look, turnsAt } = gaze;
      const isTurning = time >= turnsAt;
      if (isTurning) {
        const to = direction(places, focus);
        goal = {
          pitch: VISITOR.pitch + clamp(to.pitch * look.turn, -NECK_LIMITS.up, NECK_LIMITS.down) + lean.pitch,
          roll: lean.roll + (next === 'listening' ? TILT.listening : 0) + TILT.turning * to.yaw * look.turn,
          yaw: VISITOR.yaw + clamp(to.yaw * look.turn, -NECK_LIMITS.side, NECK_LIMITS.side) + lean.yaw,
        };
      }
      const stiffness = stiffnessOf(next, look);
      yaw = follow(yaw, goal.yaw, stiffness, dt);
      pitch = follow(pitch, goal.pitch, stiffness, dt);
      roll = follow(roll, goal.roll, TILT_STIFFNESS, dt);

      return {
        angleLeft: next === 'speaking' && isTurning ? Math.hypot(yaw.value - goal.yaw, pitch.value - goal.pitch) : null,
        neck: { pitch: pitch.value, roll: roll.value, yaw: yaw.value },
      };
    },
  };
}
