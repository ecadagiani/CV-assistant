import { describe, expect, it } from 'vitest';

import { createVoice } from './voice';

/** A head that already faces the visitor. */
const READY = { angleLeft: 0, canSpeak: true, isReady: true, speech: null };
/** It takes two seconds to say. */
const SHORT = { id: 'a', isGreeting: false, text: 'Hello.' };
/** It takes eight seconds to say. */
const LONG = { id: 'a', isGreeting: false, text: 'All the letters of an answer that goes on. '.repeat(20) };
const SILENCE = { opening: 0, phase: 'silent' };

describe('createVoice', () => {
  describe('the turn to the visitor', () => {
    it('should come before the words when a text arrives', () => {
      expect(createVoice().step(0.1, { ...READY, angleLeft: null, speech: LONG }).phase).toBe('turning');
    });

    it.each([
      { angleLeft: 0.16, phase: 'turning' },
      { angleLeft: 0.14, phase: 'talking' },
    ])('should leave the head $phase when $angleLeft of one radian is left', ({ angleLeft, phase }) => {
      const voice = createVoice();
      voice.step(0.1, { ...READY, angleLeft: 1, speech: LONG });

      expect(voice.step(0.1, { ...READY, angleLeft, speech: LONG }).phase).toBe(phase);
    });

    it('should let the words start when the head already faced the visitor', () => {
      expect(createVoice().step(0.1, { ...READY, angleLeft: 0.04, speech: LONG }).phase).toBe('talking');
    });

    it('should let the words start when something keeps the head from turning for 1.5 s', () => {
      const voice = createVoice();
      voice.step(1.5, { ...READY, angleLeft: 1, speech: LONG });

      expect(voice.step(0.1, { ...READY, angleLeft: 1, speech: LONG }).phase).toBe('talking');
    });

    it('should hold the words when the head is not ready, however long it takes', () => {
      const voice = createVoice();
      voice.step(2, { ...READY, isReady: false, speech: LONG });

      expect(voice.step(0.1, { ...READY, isReady: false, speech: LONG }).phase).toBe('turning');
    });

    it('should still come first when the head has just become ready', () => {
      const voice = createVoice();
      voice.step(2, { ...READY, angleLeft: 1, isReady: false, speech: LONG });

      expect(voice.step(0.1, { ...READY, angleLeft: 1, speech: LONG }).phase).toBe('turning');
    });
  });

  describe('the words', () => {
    it('should open the mouth when they start', () => {
      const speech = { id: 'a', isGreeting: false, text: 'Aaah' };

      expect(createVoice().step(0.1, { ...READY, speech })).toStrictEqual({ opening: 1, phase: 'talking' });
    });

    it.each([
      { name: 'a short text', seconds: 1.9, speech: SHORT },
      { name: 'a long text', seconds: 7.9, speech: LONG },
      { name: 'a greeting, however long', seconds: 0.9, speech: { ...LONG, isGreeting: true } },
    ])('should still come after $seconds s when the head says $name', ({ seconds, speech }) => {
      const voice = createVoice();
      voice.step(seconds, { ...READY, speech });

      expect(voice.step(0.01, { ...READY, speech }).phase).toBe('talking');
    });

    it.each([
      { name: 'a short text', seconds: 2, speech: SHORT },
      { name: 'a long text', seconds: 8, speech: LONG },
      { name: 'a greeting, however long', seconds: 1, speech: { ...LONG, isGreeting: true } },
    ])('should be over after $seconds s when the head says $name', ({ seconds, speech }) => {
      const voice = createVoice();
      voice.step(seconds, { ...READY, speech });

      expect(voice.step(0.01, { ...READY, speech })).toStrictEqual(SILENCE);
    });

    it('should last for the whole text when it grows', () => {
      const voice = createVoice();
      voice.step(1, { ...READY, speech: SHORT });

      voice.step(6, { ...READY, speech: LONG });

      expect(voice.step(0.01, { ...READY, speech: LONG }).phase).toBe('talking');
    });

    it('should not start again when a text that was said grows', () => {
      const voice = createVoice();
      voice.step(2, { ...READY, speech: SHORT });
      voice.step(0.1, { ...READY, speech: SHORT });

      expect(voice.step(0.1, { ...READY, speech: LONG })).toStrictEqual(SILENCE);
    });

    it('should wait for another turn when the next text arrives', () => {
      const voice = createVoice();
      voice.step(1, { ...READY, speech: LONG });

      expect(voice.step(0.1, { ...READY, angleLeft: null, speech: { ...LONG, id: 'b' } }).phase).toBe('turning');
    });
  });

  describe('a text that is never said', () => {
    it('should be the one that comes back when the head was interrupted', () => {
      const voice = createVoice();
      voice.step(1, { ...READY, speech: LONG });
      voice.step(0.1, READY);

      expect(voice.step(0.1, { ...READY, speech: LONG })).toStrictEqual(SILENCE);
    });

    it('should be the one that arrived when the head could not speak', () => {
      const voice = createVoice();
      voice.step(0.1, { ...READY, canSpeak: false, speech: LONG });

      expect(voice.step(0.1, { ...READY, speech: LONG })).toStrictEqual(SILENCE);
    });

    it('should be the one that the head skipped when it was still', () => {
      const voice = createVoice();
      voice.skip(LONG);

      expect(voice.step(0.1, { ...READY, speech: LONG })).toStrictEqual(SILENCE);
    });
  });
});
