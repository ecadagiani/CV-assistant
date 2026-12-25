import type { Speech } from '../types';
import type { MouthMark } from './lipSync';

import { mouthMarks, speakingTime } from './lipSync';

/** A short hello of one second, whatever the page says to welcome the visitor. */
const HELLO = mouthMarks('Bonjour à vous', 1);

/** The first word starts when this share of the turn is left... */
const TURN_LEFT = 0.15;
/** ...or this angle, in radians: a head that already faced the visitor has almost nothing to turn... */
const FACING = 0.05;
/** ...or after this time, in seconds, if something keeps the head from turning. */
const LONGEST_TURN = 1.4;

type VoiceSituation = {
  /** The angle between the head and the visitor, once it turns to them to speak. */
  angleLeft: null | number;
  /** False while the head is away or offline: a text that comes then is never said, not even later. */
  canSpeak: boolean;
  /** The head is whole, and has nodded to the question: until then, the text waits. */
  isReady: boolean;
  speech: null | Speech;
};

type Voice = {
  /** The opening of the mouth, from 0 to 1. */
  opening: number;
  /** `turning`: the head turns to the visitor before the first word. */
  phase: 'silent' | 'talking' | 'turning';
};

/** The text that the head turns to the visitor to say. Times are in seconds. */
type Saying = {
  marks: MouthMark[];
  phase: 'talking' | 'turning';
  speech: Speech;
  /** Since the first word. */
  talkingFor: number;
  /** Since the head was ready to turn. */
  turningFor: number;
  /** The angle that it had to turn. */
  widestAngle: number;
};

const marksOf = ({ isGreeting, text }: Speech): MouthMark[] =>
  isGreeting ? HELLO : mouthMarks(text, speakingTime(text));

const start = (speech: Speech): Saying => ({
  marks: marksOf(speech),
  phase: 'turning',
  speech,
  talkingFor: 0,
  turningFor: 0,
  widestAngle: 0,
});

function turn(saying: Saying, dt: number, { angleLeft, isReady }: VoiceSituation): Saying {
  const widestAngle = Math.max(saying.widestAngle, angleLeft ?? 0);
  const hasTurned = angleLeft !== null && angleLeft < Math.max(FACING, TURN_LEFT * widestAngle);
  const canTalk = isReady && (hasTurned || saying.turningFor > LONGEST_TURN);
  return {
    ...saying,
    phase: canTalk ? 'talking' : 'turning',
    turningFor: isReady ? saying.turningFor + dt : 0,
    widestAngle,
  };
}

/** Says each text once: the head turns to the visitor first, then speaks. */
export function createVoice() {
  const heard = new Set<string>();
  let saying: null | Saying = null;

  function listenTo(speech: Speech) {
    if (!heard.has(speech.id)) saying = start(speech);
    else if (speech.id !== saying?.speech.id) saying = null;
    else if (speech.text !== saying.speech.text) saying = { ...saying, marks: marksOf(speech), speech };
    heard.add(speech.id);
  }

  /** This text will not be said, even if it comes again. */
  function skip(speech: null | Speech) {
    if (speech) heard.add(speech.id);
    saying = null;
  }

  return {
    skip,
    step: (dt: number, situation: VoiceSituation): Voice => {
      if (situation.speech && situation.canSpeak) listenTo(situation.speech);
      else skip(situation.speech);
      // once done it lets the visitor read, even if the text still grows
      if (!saying || saying.talkingFor >= (saying.marks.at(-1)?.at ?? 0)) {
        saying = null;
        return { opening: 0, phase: 'silent' };
      }

      if (saying.phase === 'turning') saying = turn(saying, dt, situation);
      if (saying.phase === 'turning') return { opening: 0, phase: 'turning' };
      const talkingFor = saying.talkingFor + dt;
      saying = { ...saying, talkingFor };
      return { opening: saying.marks.findLast(({ at }) => at <= talkingFor)?.open ?? 0, phase: 'talking' };
    },
  };
}
