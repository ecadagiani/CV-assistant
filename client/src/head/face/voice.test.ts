import { describe, expect, it } from 'vitest';

import { createVoice } from './voice.ts';

type Voice = ReturnType<typeof createVoice>;
type Stage = Parameters<Voice['step']>[1];

const FRAME = 1 / 60;
const LONG = 'All the letters of an answer that goes on and on. '.repeat(20);
/** An answer to say. */
const say = (text: string, id = 'a') => ({ id, isGreeting: false, text });
/** A head that faces the visitor, whole, with nothing to say. */
const FACING: Stage = { angleLeft: 0, canSpeak: true, isReady: true, speech: null };

/** The seconds until the voice is in the state asked for; null after ten seconds. */
function timeUntil(voice: Voice, isDone: (now: ReturnType<Voice['step']>) => boolean, stage: Partial<Stage>) {
  for (let frame = 0; frame < 600; frame++)
    if (isDone(voice.step(FRAME, { ...FACING, ...stage }))) return frame * FRAME;
  return null;
}

describe('the voice', () => {
  it('says a text, then closes the mouth', () => {
    const voice = createVoice();
    const speech = say('Hello.');

    expect(voice.step(FRAME, { ...FACING, speech })).toMatchObject({ isSpeaking: true, isTalking: true });

    const silence = timeUntil(voice, ({ isSpeaking }) => !isSpeaking, { speech });

    expect(silence).toBeCloseTo(2, 1);
    expect(voice.step(FRAME, { ...FACING, speech })).toStrictEqual({ isSpeaking: false, isTalking: false, opening: 0 });
  });

  it.each([
    ['a third of the time that it takes to read', LONG.slice(0, 360), 5],
    ['eight seconds at most', LONG, 8],
  ])('says a text for %s', (_name, text, seconds) => {
    const silence = timeUntil(createVoice(), ({ isSpeaking }) => !isSpeaking, { speech: say(text) });

    expect(silence).toBeCloseTo(seconds, 1);
  });

  it('greets in two words, however long the welcome of the page is', () => {
    const speech = { ...say(LONG), isGreeting: true };

    expect(timeUntil(createVoice(), ({ isSpeaking }) => !isSpeaking, { speech })).toBeCloseTo(1, 1);
  });

  it('waits until the head has turned', () => {
    const voice = createVoice();
    const speech = say(LONG);

    expect(voice.step(FRAME, { ...FACING, angleLeft: null, speech })).toMatchObject({
      isSpeaking: true,
      isTalking: false,
    });
    expect(voice.step(FRAME, { ...FACING, angleLeft: 1, speech }).isTalking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, angleLeft: 0.2, speech }).isTalking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, angleLeft: 0.14, speech }).isTalking).toBe(true);
  });

  it('does not wait for ever for a head that cannot turn', () => {
    const wait = timeUntil(createVoice(), ({ isTalking }) => isTalking, {
      angleLeft: 1,
      speech: say(LONG),
    });

    expect(wait).toBeCloseTo(1.4, 1);
  });

  it('waits for a head that is being built, or that nods, then lets it turn', () => {
    const voice = createVoice();
    const speech = say(LONG);

    expect(timeUntil(voice, ({ isTalking }) => isTalking, { angleLeft: 1, isReady: false, speech })).toBeNull();
    expect(timeUntil(voice, ({ isTalking }) => isTalking, { angleLeft: 1, speech })).toBeCloseTo(1.4, 1);
  });

  it('goes on with a text that grows, for the time of the whole text', () => {
    const voice = createVoice();
    let silence: null | number = null;
    for (let frame = 0; silence === null && frame < 600; frame++) {
      const speech = say(LONG.slice(0, Math.min(360, 20 + 4 * frame)));
      if (!voice.step(FRAME, { ...FACING, speech }).isSpeaking) silence = frame * FRAME;
    }

    expect(silence).toBeCloseTo(5, 1);
  });

  it('does not start again for the end of a text that was late', () => {
    const voice = createVoice();
    timeUntil(voice, ({ isSpeaking }) => !isSpeaking, { speech: say('One moment.') });

    expect(voice.step(FRAME, { ...FACING, speech: say(LONG) }).isSpeaking).toBe(false);
  });

  it('says each text once, even when it comes back', () => {
    const voice = createVoice();
    const speech = say(LONG);
    voice.step(FRAME, { ...FACING, speech });

    expect(voice.step(FRAME, FACING).isSpeaking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, speech: { ...speech, id: 'b' } }).isSpeaking).toBe(true);
  });

  it('says the next text from its first word, once the head has turned again', () => {
    const voice = createVoice();
    timeUntil(voice, ({ isSpeaking }) => !isSpeaking, { speech: say(LONG) });
    const speech = say(LONG, 'b');

    expect(voice.step(FRAME, { ...FACING, angleLeft: null, speech })).toMatchObject({
      isSpeaking: true,
      isTalking: false,
    });
    expect(timeUntil(voice, ({ isSpeaking }) => !isSpeaking, { speech })).toBeCloseTo(8, 1);
  });

  it('never says a text that it had to skip', () => {
    const voice = createVoice();
    const speech = say(LONG);
    voice.skip(speech);

    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
  });

  it('never says a text that came when it could not speak', () => {
    const voice = createVoice();
    const speech = say(LONG);

    expect(voice.step(FRAME, { ...FACING, canSpeak: false, speech }).isSpeaking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
  });

  it('stops for good when it cannot speak any more', () => {
    const voice = createVoice();
    const speech = say(LONG);
    voice.step(FRAME, { ...FACING, speech });
    voice.step(FRAME, { ...FACING, canSpeak: false, speech });

    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
  });
});
