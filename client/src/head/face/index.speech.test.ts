/** What the head does from a question to its answer: it nods, turns to the visitor, and speaks. */
import { describe, expect, it } from 'vitest';

import { HEAD_INPUT } from '../../../test/helpers/headInput.ts';
import { arrived, FRAME, last, play, SPEECH } from '../../../test/helpers/playedFace.ts';

describe('a question', () => {
  it('makes the head nod', () => {
    const [idle, thinking] = [arrived(), arrived()].map((face, i) =>
      play(face, 0.3, { activity: i ? 'thinking' : 'idle' }),
    );

    expect((thinking?.at(-1)?.pose.pitch ?? 0) - (idle?.at(-1)?.pose.pitch ?? 0)).toBeGreaterThan(0.05);
  });

  it('cuts what the head was saying, and its answer waits for the end of the nod', () => {
    const face = arrived();
    play(face, 1, { speech: SPEECH });
    const [first, ...nod] = play(face, 0.2, { activity: 'thinking' });

    expect(first?.activity).toBe('thinking');
    expect(last(nod).jaw).toBeLessThan(0.1);

    const answer = play(face, 2, { speech: { ...SPEECH, id: 'b' } });
    const firstWord = answer.findIndex(({ jaw }) => jaw > 0.05) * FRAME;
    expect(firstWord).toBeGreaterThan(0.4);
    expect(firstWord).toBeLessThan(0.7);
  });

  it('starts and ends the nod without a jolt', () => {
    const pitches = play(arrived(), 1, { activity: 'thinking' }).map(({ pose }) => pose.pitch);
    // from a head at rest
    const speeds = [0, ...pitches.slice(1).map((pitch, i) => (pitch - (pitches[i] ?? NaN)) / FRAME)];
    const jolts = speeds.slice(1).map((speed, i) => Math.abs(speed - (speeds[i] ?? NaN)));

    expect(Math.max(...speeds)).toBeGreaterThan(0.3);
    expect(Math.max(...jolts)).toBeLessThan(0.15);
  });
});

describe('the speech', () => {
  it('wins over what the page does, and gives way when it ends', () => {
    const face = arrived();

    expect(last(play(face, 1, { activity: 'thinking' }))).toMatchObject({
      activity: 'thinking',
      talking: 0,
      thinking: 1,
    });

    const words = play(face, 2, { activity: 'reading', speech: SPEECH }).slice(-30);

    expect(words.every(({ activity, talking }) => activity === 'speaking' && talking === 1)).toBe(true);
    expect(last(words).thinking).toBe(0);
    expect(last(play(face, 4, { activity: 'reading', speech: SPEECH })).activity).toBe('reading');
  });

  it('shows a mouth that talks as soon as it moves', () => {
    const frames = play(arrived(), 2, { speech: SPEECH });
    const firstMove = frames.find(({ jaw }) => jaw > 0.1);

    expect(firstMove?.talking).toBeGreaterThan(0.5);
  });

  it('moves the jaw, then closes it', () => {
    const face = arrived();
    const widest = Math.max(...play(face, 2, { speech: SPEECH }).map(({ jaw }) => jaw));

    expect(widest).toBeGreaterThan(0.25);
    expect(widest).toBeLessThanOrEqual(0.62);
    expect(last(play(face, 1)).jaw).toBeLessThan(0.02);
  });

  it('waits for the head to turn, even if a calm moment stopped the one before', () => {
    const face = arrived();
    play(face, 2, { speech: SPEECH });
    play(face, FRAME, { isCalm: true });
    const frames = play(face, 0.05, { activity: 'reading', speech: { ...SPEECH, id: 'b' } });

    expect(frames.every(({ activity, talking }) => activity === 'speaking' && talking === 0)).toBe(true);
  });

  it('does not open a head without a connection', () => {
    const frames = play(arrived(), 2, { activity: 'off', speech: SPEECH });

    expect(frames.every(({ activity, jaw }) => activity === 'off' && jaw === 0)).toBe(true);
  });

  it('is lost for a head that has no place on the page', () => {
    const face = arrived();
    play(face, 0.1, { places: { ...HEAD_INPUT.places, slot: null }, speech: SPEECH });

    expect(play(face, 1, { speech: SPEECH }).every(({ activity }) => activity === 'idle')).toBe(true);
  });
});
