/** What the head does from a question to its answer: it nods, turns to the visitor, then speaks. */
import { describe, expect, it } from 'vitest';

import { createFace } from '.';
import { HEAD_INPUT } from '../../../test/helpers/headInput';

const SITUATION = { head: { center: { x: 1100, y: 420 }, size: 500 }, input: HEAD_INPUT, pointer: null };
const QUESTION = { ...SITUATION, input: { ...HEAD_INPUT, activity: 'thinking' } } as const;
/** Two seconds with the mouth wide open. */
const SPEECH = { id: 'a', isGreeting: false, text: 'a'.repeat(100) };
const ANSWER = { ...SITUATION, input: { ...HEAD_INPUT, activity: 'reading', speech: SPEECH } } as const;

describe('createFace', () => {
  describe('a question', () => {
    it('should make the head nod when it has just come', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.016, SITUATION);

      expect(face.step(0.31, QUESTION).pose.pitch).toBeGreaterThan(0.2);
    });

    it('should close the mouth when the head was speaking', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, ANSWER);
      face.step(0.1, ANSWER);
      face.step(0.1, ANSWER);

      expect(face.step(0.5, QUESTION)).toMatchObject({ activity: 'thinking', jaw: expect.closeTo(0) as number });
    });
  });

  describe('an answer', () => {
    it('should turn the head to the visitor when no word is said yet', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();

      expect(face.step(0.1, ANSWER)).toMatchObject({ activity: 'speaking', jaw: 0, talking: 0 });
    });

    it('should open the mouth when the head has turned', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, ANSWER);
      face.step(0.1, ANSWER);

      expect(face.step(0.5, ANSWER).jaw).toBeCloseTo(0.62);
    });

    it('should switch the cells of the mouth fast when it starts to move', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, ANSWER);
      face.step(0.1, ANSWER);

      expect(face.step(0.05, ANSWER).talking).toBe(1);
    });

    it('should wait when the head is still arriving', () => {
      const face = createFace(() => 0.5);
      face.step(0.5, ANSWER);
      face.step(0.5, ANSWER);

      expect(face.step(0.5, ANSWER).jaw).toBe(0);
    });

    it('should wait when the head nods to the question', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, QUESTION);
      face.step(0.1, ANSWER);
      face.step(0.1, ANSWER);

      expect(face.step(0.1, ANSWER).jaw).toBe(0);
    });

    it('should wait for another turn when the face froze during the previous one', () => {
      const next = { ...ANSWER, input: { ...ANSWER.input, speech: { ...SPEECH, id: 'b' } } };
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, ANSWER);
      face.step(0.1, ANSWER);
      face.step(0.016, { ...SITUATION, input: { ...HEAD_INPUT, isStill: true } });

      expect(face.step(0.05, next)).toMatchObject({ activity: 'speaking', talking: 0 });
    });

    it('should give way to what the page does when it is said', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, ANSWER);
      face.step(0.1, ANSWER);
      face.step(2, ANSWER);

      expect(face.step(0.5, ANSWER)).toMatchObject({ activity: 'reading', jaw: expect.closeTo(0) as number });
    });

    it('should not be said when the connection is lost', () => {
      const offline = { ...ANSWER, input: { ...ANSWER.input, activity: 'off' } } as const;
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, offline);
      face.step(0.1, offline);

      expect(face.step(0.5, offline)).toMatchObject({ activity: 'off', jaw: 0 });
    });

    it('should be lost when it comes to a head without a place on the page', () => {
      const face = createFace(() => 0.5);
      face.skipArrival();
      face.step(0.1, { ...ANSWER, input: { ...ANSWER.input, places: { ...HEAD_INPUT.places, slot: null } } });

      expect(face.step(0.1, ANSWER).activity).toBe('reading');
    });
  });
});
