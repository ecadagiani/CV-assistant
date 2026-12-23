import { describe, expect, it } from 'vitest';

import type { HeadInput } from '../types.ts';
import type { Face, FaceFrame, FaceStage } from './index.ts';

import { HEAD_INPUT, plainPalette } from '../../../test/helpers/headInput.ts';
import { seededRandom } from '../../../test/helpers/seededRandom.ts';
import { VISITOR } from '../viewpoint.ts';
import { createFace } from './index.ts';

const FRAME = 1 / 60;
const SPEECH = { id: 'a', text: 'A long answer that takes some time to say, from the first word to the last one.' };
const STAGE: FaceStage = { focus: { center: { x: 1100, y: 420 }, size: 500 }, input: HEAD_INPUT, pointer: null };
const ON_THE_BROW = { isTouch: false, place: { x: 1100, y: 300 } };

function play(face: Face, seconds: number, input: Partial<HeadInput> = {}, pointer: FaceStage['pointer'] = null) {
  const seen: FaceFrame[] = [];
  for (let frame = 0; frame < Math.max(1, Math.round(seconds / FRAME)); frame++) {
    seen.push(face.step(FRAME, { ...STAGE, input: { ...HEAD_INPUT, ...input }, pointer }));
  }
  return seen;
}
const start = () => createFace(seededRandom(1));
/** A face that has already arrived. */
function arrived() {
  const face = start();
  face.skipArrival();
  return face;
}
const last = (frames: readonly FaceFrame[]) => {
  const frame = frames.at(-1);
  if (!frame) throw new Error('no frame was played');
  return frame;
};

describe('the arrival', () => {
  it('builds the head in 2.2 seconds, once', () => {
    const face = start();
    const absences = play(face, 2.1).map(({ absence }) => absence);

    expect(absences[0]).toBeGreaterThan(0.99);
    expect(absences).toStrictEqual(absences.toSorted((a, b) => b - a));
    expect(absences.at(-1)).toBeGreaterThan(0);

    expect(last(play(face, 0.2)).absence).toBe(0);
    expect(play(face, 1).every(({ absence }) => absence === 0)).toBe(true);
  });

  it('is skipped when the visitor could not see it', () => {
    expect(last(play(arrived(), FRAME)).absence).toBe(0);
  });

  it('waits for a place on the page', () => {
    const face = start();
    play(face, 2, { places: { ...HEAD_INPUT.places, slot: null } });

    expect(last(play(face, FRAME)).absence).toBeGreaterThan(0.99);
  });

  it('comes before the first word', () => {
    const frames = play(start(), 3, { speech: SPEECH });
    const firstWord = frames.findIndex(({ jaw }) => jaw > 0.05);

    expect(firstWord * FRAME).toBeGreaterThan(2.2);
    expect(frames[0]?.activity).toBe('speaking');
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
    const frames = play(face, 0.15, { activity: 'reading', speech: { ...SPEECH, id: 'b' } });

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

describe('a lost connection', () => {
  it('takes the head apart and lets it hang, then builds it again', () => {
    const face = arrived();
    play(face, 1);

    expect(last(play(face, 0.5, { activity: 'off' })).absence).toBeLessThan(1);

    const { absence, isMoving, pose } = last(play(face, 5, { activity: 'off' }));

    expect(absence).toBe(1);
    expect(pose.pitch).toBeGreaterThan(VISITOR.pitch + 0.25);
    expect(isMoving).toBe(false);
    expect(last(play(face, 0.5)).absence).toBeLessThan(1);
    expect(last(play(face, 0.7)).absence).toBe(0);
  });

  it('shows nothing of a head that never had one, and opens the filter of its arrival before it sleeps', () => {
    const face = start();
    const frames = play(face, 5, { activity: 'off' });
    const firstSleep = frames.findIndex(({ isMoving }) => !isMoving);

    expect(frames.every(({ absence }) => absence === 1)).toBe(true);
    expect(frames[firstSleep]?.filter).toMatchObject({ coarse: 0, medium: 0 });
    expect(firstSleep).toBeGreaterThan(0);
  });
});

describe('the filter', () => {
  it.each(['idle', 'listening', 'thinking'] as const)('closes on the mouse when the head is %s', (activity) => {
    expect(last(play(arrived(), 1, { activity }, ON_THE_BROW)).filter.coarse).toBeGreaterThan(0.2);
  });

  it.each(['off', 'reading'] as const)('stays open when the head is %s', (activity) => {
    expect(last(play(arrived(), 1, { activity }, ON_THE_BROW)).filter.coarse).toBe(0);
  });

  it('stays open while it speaks', () => {
    expect(last(play(arrived(), 1, { speech: SPEECH }, ON_THE_BROW)).filter.coarse).toBe(0);
  });
});

describe('the gaze', () => {
  it('follows the mouse, not a finger', () => {
    const [mouse = NaN, finger = NaN] = [false, true].map((isTouch) => {
      const face = arrived();
      const frames = Array.from({ length: 60 }, (_, i) =>
        face.step(FRAME, { ...STAGE, pointer: { isTouch, place: { x: 1800 + 5 * i, y: 420 } } }),
      );
      return last(frames).pose.yaw;
    });

    expect(mouse - finger).toBeGreaterThan(0.2);
  });
});

describe('a question', () => {
  it('makes the head nod', () => {
    const [idle, thinking] = [arrived(), arrived()].map((face, i) =>
      play(face, 0.3, { activity: i ? 'thinking' : 'idle' }),
    );

    expect((thinking?.at(-1)?.pose.pitch ?? 0) - (idle?.at(-1)?.pose.pitch ?? 0)).toBeGreaterThan(0.05);
  });
});

describe('a calm face', () => {
  it('is whole at once, looks at the visitor and asks for nothing more', () => {
    const [frame] = play(start(), FRAME, { isCalm: true }, ON_THE_BROW);

    expect(frame).toMatchObject({
      absence: 0,
      activity: 'idle',
      filter: { coarse: 0, medium: 0 },
      isMoving: false,
      isStill: true,
      jaw: 0,
      pose: { ...VISITOR, lift: 0, roll: 0 },
    });
  });

  it('does not move, whatever the page does', () => {
    const face = start();
    const still = last(play(face, FRAME, { isCalm: true }));

    for (const activity of ['listening', 'off', 'reading', 'thinking'] as const) {
      expect(last(play(face, 1, { activity, isCalm: true, speech: SPEECH }))).toStrictEqual({ ...still, activity });
    }
  });

  it('moves again, even if it slept before', () => {
    const face = arrived();
    play(face, 5, { activity: 'off' });
    play(face, FRAME, { activity: 'off', isCalm: true });

    expect(play(face, 1).every(({ isMoving }) => isMoving)).toBe(true);
  });

  it('changes its colors at once', () => {
    const face = start();
    play(face, 1, { isCalm: true });

    expect(last(play(face, FRAME, { isCalm: true, palette: plainPalette('#ffffff') })).palette.head).toStrictEqual([
      1, 1, 1,
    ]);
  });

  it('starts to move again without a second arrival, and without the text of before', () => {
    const face = start();
    play(face, FRAME, { isCalm: true, speech: SPEECH });
    const frames = play(face, 1, { speech: SPEECH });

    expect(frames.every(({ absence, activity }) => absence === 0 && activity === 'idle')).toBe(true);
    expect(last(frames).isMoving).toBe(true);
  });
});

describe('a face without a place', () => {
  const away = { places: { ...HEAD_INPUT.places, slot: null } };

  it('stops, once its colors have changed', () => {
    const face = arrived();
    play(face, 1);

    expect(last(play(face, FRAME, away)).isMoving).toBe(false);
    expect(last(play(face, FRAME, { ...away, palette: plainPalette('#ffffff') })).isMoving).toBe(true);
    expect(last(play(face, 0.5, { ...away, palette: plainPalette('#ffffff') })).isMoving).toBe(false);
  });
});
