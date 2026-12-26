/** What the head does, one step at a time. It draws nothing and has no clock: time and chance are arguments. */
import type { RgbPalette } from '../colors';
import type { HeadBox } from '../placement';
import type { Pointer } from '../pointer';
import type { HeadActivity, HeadInput, PageActivity } from '../types';
import type { Filter } from './filter';
import type { Occupation } from './looks';
import type { Pose } from './posture';

import { toRgbPalette } from '../colors';
import { moveToward, smooth } from '../math';
import { createAttention } from './attention';
import { createFilter, OPEN_FILTER } from './filter';
import { createMoods } from './moods';
import { createMouth } from './mouth';
import { createPaletteFade } from './paletteFade';
import { createPosture, STILL_POSE } from './posture';
import { createVoice } from './voice';

type FaceSituation = { head: HeadBox; input: HeadInput; pointer: null | Pointer };

/** The face at one moment. A share goes from 0 to 1. */
export type FaceFrame = {
  /** Share of the head that is missing: before it arrives, or without a connection. */
  absence: number;
  activity: Exclude<HeadActivity, 'flat'>;
  filter: Filter;
  /** False once nothing changes: there is no need for another frame. */
  isMoving: boolean;
  /** The face is frozen: its cells are drawn afresh, without the previous frame. */
  isStill: boolean;
  /** The opening of the jaw, as a share of what the mesh allows. */
  jaw: number;
  palette: RgbPalette;
  pose: Pose;
  /** Share of the cells that switch on in the accent color. */
  sparkle: number;
  /** How much the mouth is talking, as a share: its cells switch faster. */
  talking: number;
  thinking: number;
  /** In seconds. */
  time: number;
};

export type Face = {
  /** The visitor could not see the head arrive: it is there at once. */
  skipArrival: () => void;
  step: (dt: number, situation: FaceSituation) => FaceFrame;
};

/** In seconds. */
const ARRIVAL_TIME = 2.2;
/** How long the cells that switched last go on fading once nothing else moves, in seconds. */
const SETTLING_TIME = 0.5;
/** The still face is drawn as it is at this second: the holes of its neck depend on the time. */
const STILL_TIME = 3;

const createParts = (random: () => number, isOff: boolean) => ({
  attention: createAttention(random),
  fade: createPaletteFade(),
  filter: createFilter(),
  moods: createMoods({ isOff }),
  mouth: createMouth(),
  posture: createPosture(),
});

function occupationOf(activity: PageActivity, isSpeaking: boolean): null | Occupation {
  if (isSpeaking) return 'speaking';
  return activity === 'off' ? null : activity;
}

const stillFrame = ({ activity, palette }: HeadInput): FaceFrame => ({
  absence: 0,
  activity,
  filter: OPEN_FILTER,
  isMoving: false,
  isStill: true,
  jaw: 0,
  palette: toRgbPalette(palette),
  pose: STILL_POSE,
  sparkle: 0,
  talking: 0,
  thinking: 0,
  time: STILL_TIME,
});

export function createFace(random: () => number): Face {
  const voice = createVoice();
  /** Null while the face is still: they start afresh when it moves again. */
  let parts: null | ReturnType<typeof createParts> = null;
  /** From 1, before the head arrives, to 0. */
  let arrivalLeft = 1;
  let angleLeft: null | number = null;
  let isNodding = false;
  let time = 0;
  let settling = 0;

  function movingFrame(dt: number, { head, input, pointer }: FaceSituation): FaceFrame {
    const { activity, palette, places, speech } = input;
    const isAway = places.slot === null;
    const isOff = activity === 'off';
    if (!parts) {
      parts = createParts(random, isOff);
      settling = SETTLING_TIME;
    }
    time += dt;

    // the voice waits for the turn and the nod, as the previous frame left them
    const isReady = arrivalLeft === 0 && !isNodding;
    const said = voice.step(dt, { angleLeft, canSpeak: !isAway && !isOff, isReady, speech });
    const occupation = occupationOf(activity, said.phase !== 'silent');
    const isThinking = occupation === 'thinking';

    if (!isAway) arrivalLeft = moveToward(arrivalLeft, 0, dt / ARRIVAL_TIME);
    const moods = parts.moods.step(dt, { isOff, isTalking: said.phase === 'talking', isThinking });
    const absence = Math.max(smooth(arrivalLeft), moods.off);
    const mouth = parts.mouth.step(dt, said.opening);

    const place = pointer?.place ?? null;
    // the head looks at a mouse, not at a finger that presses the page
    const mouse = pointer?.isTouch ? null : place;
    const attention = parts.attention.step(dt, { head, occupation, places, pointer: mouse });
    const posture = parts.posture.step(dt, {
      absence,
      isThinking,
      mouthEcho: mouth.echo,
      neck: attention.neck,
      talking: moods.talking,
      time,
    });
    angleLeft = attention.angleLeft;
    isNodding = posture.isNodding;

    const filter = parts.filter.step(dt, { arrivalLeft, head, pointer: isOff ? null : place });
    const fade = parts.fade.step(dt, palette);

    const isChanging = arrivalLeft > 0 || [filter, moods, mouth, posture].some(({ isMoving }) => isMoving);
    settling = isChanging ? SETTLING_TIME : settling - dt;
    return {
      absence,
      activity: occupation ?? 'off',
      filter: filter.filter,
      isMoving: fade.isMoving || (settling > 0 && !isAway),
      isStill: false,
      jaw: mouth.jaw,
      palette: fade.palette,
      pose: posture.pose,
      sparkle: posture.sparkle,
      talking: Math.max(moods.talking, mouth.liveliness),
      thinking: moods.thinking,
      time,
    };
  }

  return {
    skipArrival: () => {
      arrivalLeft = 0;
    },
    step: (dt, situation) => {
      if (!situation.input.isStill) return movingFrame(dt, situation);
      voice.skip(situation.input.speech); // the visitor is already reading it: said later, it would come too late
      arrivalLeft = 0;
      angleLeft = null;
      isNodding = false;
      parts = null;
      return stillFrame(situation.input);
    },
  };
}
