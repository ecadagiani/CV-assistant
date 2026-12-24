/**
 * Everything that moves in the head, one step at a time. It draws nothing and reads no clock: the time, the random
 * numbers and what the page says are arguments.
 */
import type { PaintedPalette } from '../colors';
import type { Focus } from '../placement';
import type { Pointer } from '../pointer';
import type { HeadActivity, HeadInput } from '../types';
import type { Filter } from './filter';
import type { Occupation } from './looks';
import type { Pose } from './posture';

import { paint } from '../colors';
import { moveToward, smooth } from '../math';
import { createAttention } from './attention';
import { createFilter, OPEN_FILTER } from './filter';
import { createMoods } from './moods';
import { createMouth } from './mouth';
import { createPaletteFade } from './paletteFade';
import { createPosture, STILL_POSE } from './posture';
import { createVoice } from './voice';

export type FaceStage = { focus: Focus; input: HeadInput; pointer: null | Pointer };

/** The face at one moment. A share goes from 0 to 1. */
export type FaceFrame = {
  /** Share of the head that is missing: before it arrives, or without a connection. */
  absence: number;
  activity: Exclude<HeadActivity, 'still'>;
  filter: Filter;
  /** False once nothing changes any more: there is no need for another frame. */
  isMoving: boolean;
  /** Nothing of the frame before may be seen in this one. */
  isStill: boolean;
  /** The opening of the jaw, as a share of what the mesh allows. */
  jaw: number;
  palette: PaintedPalette;
  pose: Pose;
  /** Share of the cells that switch on in the accent color. */
  sparkle: number;
  /** Share of a mouth that talks: its cells switch faster. */
  talking: number;
  thinking: number;
  /** In seconds. */
  time: number;
};

export type Face = {
  /** The visitor could not see the head arrive: it is there. */
  skipArrival: () => void;
  step: (dt: number, stage: FaceStage) => FaceFrame;
};

const ARRIVAL_TIME = 2.2;
/** The cells that switched last fade for a while after the last movement. */
const SETTLING_TIME = 0.5;
/** The still face is the one of this moment: the holes of its neck depend on the time. */
const STILL_TIME = 3;

/** The filter closes on a pointer while the head has nothing else to show: neither a voice, nor a text to read. */
const isFilterReactive = (occupation: null | Occupation): boolean =>
  occupation === 'idle' || occupation === 'listening' || occupation === 'thinking';

/** What a calm face forgets. */
const createParts = (random: () => number, isOff: boolean) => ({
  attention: createAttention(random),
  fade: createPaletteFade(),
  filter: createFilter(),
  moods: createMoods({ isOff }),
  mouth: createMouth(),
  posture: createPosture(),
});

const stillFrame = ({ activity, palette }: HeadInput): FaceFrame => ({
  absence: 0,
  activity,
  filter: OPEN_FILTER,
  isMoving: false,
  isStill: true,
  jaw: 0,
  palette: paint(palette),
  pose: STILL_POSE,
  sparkle: 0,
  talking: 0,
  thinking: 0,
  time: STILL_TIME,
});

export function createFace(random: () => number): Face {
  const voice = createVoice();
  let parts: null | ReturnType<typeof createParts> = null;
  let arrival = 1;
  let angleLeft: null | number = null;
  let isNodding = false;
  let time = 0;
  let settling = 0;

  function movingFrame(dt: number, { focus, input, pointer }: FaceStage): FaceFrame {
    const { activity, palette, places, speech } = input;
    const isAway = places.slot === null;
    const isOff = activity === 'off';
    if (!parts) {
      parts = createParts(random, isOff);
      settling = SETTLING_TIME;
    }
    time += dt;

    const isReady = arrival === 0 && !isNodding;
    const said = voice.step(dt, { angleLeft, canSpeak: !isAway && !isOff, isReady, speech });
    const occupation = said.isSpeaking ? 'speaking' : isOff ? null : activity;
    const isThinking = occupation === 'thinking';

    if (!isAway) arrival = moveToward(arrival, 0, dt / ARRIVAL_TIME);
    const moods = parts.moods.step(dt, { isOff, isTalking: said.isTalking, isThinking });
    const absence = Math.max(smooth(arrival), moods.off);
    const mouth = parts.mouth.step(dt, said.opening);
    const place = pointer?.place ?? null;
    // a finger that lands is a press on the page: it does not call the head
    const mouse = pointer?.isTouch ? null : place;
    const attention = parts.attention.step(dt, { focus, occupation, places, pointer: mouse });
    angleLeft = attention.angleLeft;
    const posture = parts.posture.step(dt, {
      absence,
      isThinking,
      neck: attention.neck,
      talking: moods.talking,
      time,
      voiceNod: mouth.nod,
    });
    isNodding = posture.isNodding;
    const filter = parts.filter.step(dt, { arrival, focus, pointer: isFilterReactive(occupation) ? place : null });
    const fade = parts.fade.step(dt, palette);

    const isChanging = arrival > 0 || [filter, moods, mouth, posture].some(({ isMoving }) => isMoving);
    settling = isChanging ? SETTLING_TIME : settling - dt;
    return {
      absence,
      activity: occupation ?? 'off',
      filter: filter.filter,
      isMoving: fade.isMoving || (settling > 0 && !isAway),
      isStill: false,
      jaw: mouth.jaw,
      palette: fade.painted,
      pose: posture.pose,
      sparkle: posture.sparkle,
      talking: Math.max(moods.talking, mouth.liveliness),
      thinking: moods.thinking,
      time,
    };
  }

  return {
    skipArrival: () => {
      arrival = 0;
    },
    step: (dt, stage) => {
      if (!stage.input.isCalm) return movingFrame(dt, stage);
      voice.skip(stage.input.speech); // the visitor reads it: said later, it would be late
      arrival = 0;
      angleLeft = null;
      isNodding = false;
      parts = null;
      return stillFrame(stage.input);
    },
  };
}
