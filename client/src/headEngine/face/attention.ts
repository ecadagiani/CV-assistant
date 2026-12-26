/** Chooses what the head looks at, and turns its neck. The page only says what is going on, and where things are. */
import type { Angles } from '../math';
import type { HeadBox } from '../placement';
import type { HeadPlaces, Point } from '../types';
import type { Look, Occupation, Range } from './looks';
import type { NeckGoal } from './neck';

import { clamp } from '../math';
import { FACING_VISITOR } from '../viewpoint';
import { FIRST_LOOKS, nextLook, NOWHERE, POINTER_LOOK } from './looks';
import { createMouseWatch } from './mouseWatch';
import { createNeck } from './neck';

type Direction = Omit<Angles, 'roll'>;

type AttentionSituation = {
  head: HeadBox;
  /** Null: nothing holds its attention, it faces the visitor. */
  occupation: null | Occupation;
  places: HeadPlaces;
  /** Where the mouse is; null when it is outside the page. */
  pointer: null | Point;
};

type Attention = {
  /** What is left of the turn to the visitor before it speaks; null until the turn starts. */
  angleLeft: null | number;
  neck: Angles;
};

/** How long the head looks at the visitor when it arrives, in seconds. */
const ARRIVAL_LOOK = 1.5;
/** The neck follows the attention with this delay, in seconds. */
const REACTION: Range = [0.05, 0.14];
/** The head never looks quite straight at its subject: these are the widest angles beside it. */
const LEAN = { pitch: 0.035, roll: 0.05, yaw: 0.07 };
/** The share of that lean when it speaks. */
const SPEAKING_LEAN = 0.25;
/** How far the neck can turn from the visitor. */
const NECK_LIMITS = { down: 0.42, side: 0.6, up: 0.32 };
/** The page is in front of the head, at this distance in heights of the head. */
const DEPTH = 1.4;
/** The head tilts while it listens, and when it turns. */
const TILT = { listening: 0.05, turning: -0.1 };

/**
 * How long the head looks at a mouse that moves, in seconds. Each move keeps it there for `afterMove`, until the look
 * is `lastMoveAt` old.
 */
const MOUSE_LOOK = { afterMove: 0.7, lastMoveAt: 3.5 };
/** Then the head leaves the mouse alone for a while, as when something new happens in the conversation. */
const MOUSE_REST: Range = [1.2, 2.2];

function stiffnessOf(occupation: null | Occupation, { subject }: Look): number {
  if (occupation === 'speaking') return 6.5;
  if (subject === 'visitor') return 3.6;
  return subject === 'pointer' ? 4.6 : 3.8;
}

function directionTo({ x, y }: Point, { center, size }: HeadBox): Direction {
  return { pitch: Math.atan((y - center.y) / (DEPTH * size)), yaw: Math.atan((x - center.x) / (DEPTH * size)) };
}

/** A look that has started. Its times are in seconds. */
type Gaze = {
  lean: Angles;
  look: Look;
  /** The direction of a look at nothing. */
  nowhere: Direction;
  since: number;
  turnsAt: number;
  until: number;
};

const STRAIGHT_GAZE: Gaze = {
  lean: { pitch: 0, roll: 0, yaw: 0 },
  look: FIRST_LOOKS.idle,
  nowhere: { pitch: 0, yaw: 0 },
  since: 0,
  turnsAt: 0,
  until: ARRIVAL_LOOK,
};

/** When a look at the mouse ends, after a move at this time: the head gets tired of a mouse that never stops. */
export const lookUntil = ({ since, until }: Pick<Gaze, 'since' | 'until'>, movedAt: number): number =>
  movedAt - since < MOUSE_LOOK.lastMoveAt ? Math.max(until, movedAt + MOUSE_LOOK.afterMove) : until;

function neckGoalOf({ lean, look }: Gaze, to: Direction, occupation: null | Occupation): NeckGoal {
  return {
    pitch: FACING_VISITOR.pitch + clamp(to.pitch * look.turn, -NECK_LIMITS.up, NECK_LIMITS.down) + lean.pitch,
    roll: lean.roll + (occupation === 'listening' ? TILT.listening : 0) + TILT.turning * to.yaw * look.turn,
    stiffness: stiffnessOf(occupation, look),
    yaw: FACING_VISITOR.yaw + clamp(to.yaw * look.turn, -NECK_LIMITS.side, NECK_LIMITS.side) + lean.yaw,
  };
}

export function createAttention(random: () => number) {
  const mouse = createMouseWatch();
  const neck = createNeck();
  let time = 0;
  let occupation: Occupation = 'idle';
  let gaze = STRAIGHT_GAZE;
  let goal: NeckGoal = { ...FACING_VISITOR, roll: 0, stiffness: stiffnessOf(occupation, gaze.look) };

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
      : STRAIGHT_GAZE.nowhere;
    gaze = { lean, look, nowhere, since: time, turnsAt, until: time + stay };
  }

  /** Looks elsewhere when something happens, or when the head has looked long enough. */
  function choose(next: null | Occupation, headSize: number) {
    if (next === null) {
      occupation = 'idle';
      gaze = { ...STRAIGHT_GAZE, until: time + ARRIVAL_LOOK };
      return;
    }
    if (next !== occupation) {
      occupation = next;
      mouse.leave(time + between(MOUSE_REST));
      lookAt(FIRST_LOOKS[next]);
      return;
    }

    const { subject } = gaze.look;
    const isOnMouse = subject === 'pointer';
    if (next === 'idle' && isOnMouse && mouse.isMoving(time)) gaze = { ...gaze, until: lookUntil(gaze, time) };
    if (next === 'idle' && !isOnMouse && mouse.catchesEye(time, headSize)) {
      lookAt(POINTER_LOOK);
    } else if (time >= gaze.until) {
      if (isOnMouse) mouse.leave(time + between(MOUSE_REST));
      lookAt(nextLook(next, subject, random));
    }
  }

  function directionOf({ look: { subject }, nowhere }: Gaze, places: HeadPlaces, head: HeadBox): Direction {
    if (subject === 'caret' || subject === 'text') return directionTo(places[subject], head);
    const mousePlace = mouse.place();
    return subject === 'pointer' && mousePlace ? directionTo(mousePlace, head) : nowhere;
  }

  return {
    step: (dt: number, { head, occupation: next, places, pointer }: AttentionSituation): Attention => {
      mouse.follow(pointer, time);
      time += dt;
      choose(next, head.size);

      // before `turnsAt`, the neck finishes its previous turn
      const isTurning = time >= gaze.turnsAt;
      if (isTurning) goal = neckGoalOf(gaze, directionOf(gaze, places, head), next);
      const angles = neck.step(dt, goal);
      const angleLeft = Math.hypot(angles.yaw - goal.yaw, angles.pitch - goal.pitch);
      return { angleLeft: next === 'speaking' && isTurning ? angleLeft : null, neck: angles };
    },
  };
}
