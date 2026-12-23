import { describe, expect, it } from 'vitest';

import { createVoice } from './voice.ts';

type Voice = ReturnType<typeof createVoice>;
type Stage = Parameters<Voice['step']>[1];

const FRAME = 1 / 60;
const LONG = 'All the letters of an answer that goes on and on. '.repeat(20);
/** A head that faces the visitor, whole, with nothing to say. */
const FACING: Stage = { angleLeft: 0, canSpeak: true, isBuilt: true, speech: null };

/** The seconds until the voice is in the state asked for; null after ten seconds. */
function timeUntil(voice: Voice, isDone: (now: ReturnType<Voice['step']>) => boolean, stage: Partial<Stage>) {
  for (let frame = 0; frame < 600; frame++)
    if (isDone(voice.step(FRAME, { ...FACING, ...stage }))) return frame * FRAME;
  return null;
}

describe('the voice', () => {
  it('says a text, then closes the mouth', () => {
    const voice = createVoice();
    const speech = { id: 'a', text: 'Hello.' };

    expect(voice.step(FRAME, { ...FACING, speech })).toMatchObject({ isSpeaking: true, isTalking: true });

    const silence = timeUntil(voice, ({ isSpeaking }) => !isSpeaking, { speech });

    expect(silence).toBeCloseTo(5 / 14 + 0.3, 1);
    expect(voice.step(FRAME, { ...FACING, speech })).toStrictEqual({ isSpeaking: false, isTalking: false, opening: 0 });
  });

  it('never speaks for more than four seconds', () => {
    const silence = timeUntil(createVoice(), ({ isSpeaking }) => !isSpeaking, { speech: { id: 'a', text: LONG } });

    expect(silence).toBeCloseTo(4, 1);
  });

  it('waits until the head has turned', () => {
    const voice = createVoice();
    const speech = { id: 'a', text: LONG };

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
      speech: { id: 'a', text: LONG },
    });

    expect(wait).toBeCloseTo(1.4, 1);
  });

  it('waits for a head that is being built, then lets it turn', () => {
    const voice = createVoice();
    const speech = { id: 'a', text: LONG };

    expect(timeUntil(voice, ({ isTalking }) => isTalking, { angleLeft: 1, isBuilt: false, speech })).toBeNull();
    expect(timeUntil(voice, ({ isTalking }) => isTalking, { angleLeft: 1, speech })).toBeCloseTo(1.4, 1);
  });

  it('goes on with a text that grows, within the same four seconds', () => {
    const voice = createVoice();
    let silence: null | number = null;
    for (let frame = 0; silence === null && frame < 600; frame++) {
      const speech = { id: 'a', text: LONG.slice(0, 20 + frame) };
      if (!voice.step(FRAME, { ...FACING, speech }).isSpeaking) silence = frame * FRAME;
    }

    expect(silence).toBeCloseTo(4, 1);
  });

  it('says each text once, even when it comes back', () => {
    const voice = createVoice();
    const speech = { id: 'a', text: LONG };
    voice.step(FRAME, { ...FACING, speech });

    expect(voice.step(FRAME, FACING).isSpeaking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, speech: { ...speech, id: 'b' } }).isSpeaking).toBe(true);
  });

  it('says the next text from its first word, once the head has turned again', () => {
    const voice = createVoice();
    timeUntil(voice, ({ isSpeaking }) => !isSpeaking, { speech: { id: 'a', text: LONG } });
    const speech = { id: 'b', text: LONG };

    expect(voice.step(FRAME, { ...FACING, angleLeft: null, speech })).toMatchObject({
      isSpeaking: true,
      isTalking: false,
    });
    expect(timeUntil(voice, ({ isSpeaking }) => !isSpeaking, { speech })).toBeCloseTo(4, 1);
  });

  it('never says a text that it had to skip', () => {
    const voice = createVoice();
    const speech = { id: 'a', text: LONG };
    voice.skip(speech);

    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
  });

  it('never says a text that came when it could not speak', () => {
    const voice = createVoice();
    const speech = { id: 'a', text: LONG };

    expect(voice.step(FRAME, { ...FACING, canSpeak: false, speech }).isSpeaking).toBe(false);
    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
  });

  it('stops for good when it cannot speak any more', () => {
    const voice = createVoice();
    const speech = { id: 'a', text: LONG };
    voice.step(FRAME, { ...FACING, speech });
    voice.step(FRAME, { ...FACING, canSpeak: false, speech });

    expect(voice.step(FRAME, { ...FACING, speech }).isSpeaking).toBe(false);
  });
});
