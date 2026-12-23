import type { Speech } from '../types.ts';
import type { MouthMark } from './speech.ts';

import { mouthMarks } from './speech.ts';

/** An answer is read much faster than it is said: past this time, in seconds, the head lets the visitor read. */
const LONGEST_SPEECH = 4;

/** The first word starts when this share of the turn is left... */
const TURN_LEFT = 0.15;
/** ...or this angle, in radians: a head that already faced the visitor has almost nothing to turn... */
const FACING = 0.05;
/** ...or after this time, in seconds, if something keeps the head from turning. */
const LONGEST_TURN = 1.4;

type VoiceStage = {
  /** The angle between the head and the visitor, once it turns to them to speak. */
  angleLeft: null | number;
  /**
   * Not while it is away or without a connection. A text that comes then is never said: later, it would be late. One
   * that comes while the page is hidden is said when the visitor is back, however long it takes: they have not read it.
   */
  canSpeak: boolean;
  /** The head is whole: while it is being built, the text waits. */
  isBuilt: boolean;
  speech: null | Speech;
};

type Voice = {
  /** From the first look at the visitor to the last word. */
  isSpeaking: boolean;
  /** From the first word to the last one. */
  isTalking: boolean;
  /** The opening of the mouth, from 0 to 1. */
  opening: number;
};

/** Says each text once: the head turns to the visitor first, and speaks after. */
export function createVoice() {
  const heard = new Set<string>();
  let current: null | Speech = null;
  let marks: MouthMark[] = [];
  let isTalking = false;
  let waited = 0;
  let widestAngle = 0;
  let elapsed = 0;

  /** It will not be said, even if it comes again. */
  function skip(speech: null | Speech) {
    if (speech) heard.add(speech.id);
    current = null;
  }

  function listenTo(speech: Speech) {
    const isNew = !heard.has(speech.id);
    if (!isNew && speech.id !== current?.id) {
      skip(speech);
      return;
    }
    if (speech.text !== current?.text) marks = mouthMarks(speech.text, LONGEST_SPEECH);
    heard.add(speech.id);
    current = speech;
    if (isNew) {
      isTalking = false;
      waited = 0;
      widestAngle = 0;
      elapsed = 0;
    }
  }

  return {
    skip,
    step: (dt: number, { angleLeft, canSpeak, isBuilt, speech }: VoiceStage): Voice => {
      if (speech && canSpeak) listenTo(speech);
      else skip(speech);
      const isSpeaking = current !== null && elapsed < (marks.at(-1)?.at ?? 0);
      if (isSpeaking && !isTalking) {
        widestAngle = Math.max(widestAngle, angleLeft ?? 0);
        const hasTurned = angleLeft !== null && angleLeft < Math.max(FACING, TURN_LEFT * widestAngle);
        isTalking = isBuilt && (hasTurned || waited > LONGEST_TURN);
        waited = isBuilt ? waited + dt : 0;
      }
      // the time also runs while a streamed text makes it wait: the end does not move
      if (isTalking) elapsed += dt;
      return {
        isSpeaking,
        isTalking: isSpeaking && isTalking,
        opening: isSpeaking && isTalking ? (marks.findLast(({ at }) => at <= elapsed)?.open ?? 0) : 0,
      };
    },
  };
}
