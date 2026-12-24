import { describe, expect, it } from 'vitest';

import type { Attention, AttentionStage } from './attention.ts';

import { seededRandom } from '../../../test/helpers/seededRandom.ts';
import { VISITOR } from '../viewpoint.ts';
import { createAttention } from './attention.ts';

const FRAME = 1 / 60;
/** The head is on the right of the page, the visitor writes at the bottom left, the text is on the left. */
const STAGE: AttentionStage = {
  focus: { center: { x: 1100, y: 420 }, size: 500 },
  occupation: 'idle',
  places: { caret: { x: 200, y: 850 }, slot: null, text: { x: 300, y: 400 } },
  pointer: null,
};

function play(attention: ReturnType<typeof createAttention>, seconds: number, stage: Partial<AttentionStage> = {}) {
  const seen: Attention[] = [];
  for (let frame = 0; frame < Math.round(seconds / FRAME); frame++) {
    seen.push(attention.step(FRAME, { ...STAGE, ...stage }));
  }
  return seen;
}
const last = (seen: readonly Attention[]) => seen.at(-1)?.neck ?? { pitch: NaN, roll: NaN, yaw: NaN };
const angleToVisitor = ({ pitch, yaw }: { pitch: number; yaw: number }) =>
  Math.hypot(yaw - VISITOR.yaw, pitch - VISITOR.pitch);

describe.each([1, 2, 3])('the attention, with the random numbers of seed %i', (seed) => {
  const start = () => createAttention(seededRandom(seed));

  it('starts on the visitor', () => {
    expect(play(start(), 1).every(({ neck }) => angleToVisitor(neck) < 1e-9)).toBe(true);
  });

  it('looks around when nothing happens, and mostly at the visitor', () => {
    const angles = play(start(), 120).map(({ neck }) => angleToVisitor(neck));

    expect(Math.max(...angles)).toBeGreaterThan(0.2);
    expect(angles.filter((angle) => angle < 0.15).length / angles.length).toBeGreaterThan(0.4);
  });

  it('looks at the caret when the visitor writes: down, and to the left', () => {
    const attention = start();
    play(attention, 1);
    const { pitch, yaw } = last(play(attention, 1.3, { occupation: 'listening' }));

    expect(yaw).toBeLessThan(VISITOR.yaw - 0.4);
    expect(pitch).toBeGreaterThan(VISITOR.pitch + 0.2);
  });

  it('looks at the text while the visitor reads', () => {
    const attention = start();
    play(attention, 1);
    const { pitch, yaw } = last(play(attention, 1.8, { occupation: 'reading' }));

    expect(yaw).toBeLessThan(VISITOR.yaw - 0.4);
    expect(Math.abs(pitch - VISITOR.pitch)).toBeLessThan(0.1);
  });

  it('looks up while it thinks', () => {
    const highest = Math.min(...play(start(), 20, { occupation: 'thinking' }).map(({ neck }) => neck.pitch));

    expect(highest).toBeLessThan(VISITOR.pitch - 0.12);
  });

  it('keeps looking at the visitor for the time that most answers take', () => {
    const attention = start();
    play(attention, 1, { occupation: 'speaking' });

    expect(play(attention, 2.5, { occupation: 'thinking' }).every(({ neck }) => angleToVisitor(neck) < 0.1)).toBe(true);
  });

  it('changes its mind in the middle of a turn without a jolt', () => {
    const attention = start();
    const yaws = [
      ...play(attention, 1),
      ...play(attention, 0.35, { occupation: 'reading' }),
      ...play(attention, 0.35, { occupation: 'speaking' }),
      ...play(attention, 0.35, { occupation: 'listening' }),
      ...play(attention, 1, { occupation: 'speaking' }),
    ].map(({ neck }) => neck.yaw);
    const speeds = yaws.slice(1).map((yaw, i) => (yaw - (yaws[i] ?? NaN)) / FRAME);
    const changes = speeds.slice(1).map((speed, i) => Math.abs(speed - (speeds[i] ?? NaN)));

    expect(Math.max(...speeds.map(Math.abs))).toBeGreaterThan(0.5);
    // in one frame, the speed never changes by more than a tenth of the fastest turn
    expect(Math.max(...changes)).toBeLessThan(0.12);
  });

  it('turns to the visitor to speak, and stays there', () => {
    const attention = start();
    play(attention, 3, { occupation: 'reading' });
    const speaking = play(attention, 4, { occupation: 'speaking' });

    expect(speaking[0]?.angleLeft).toBeNull();
    expect(speaking[12]?.angleLeft).toBeGreaterThan(0.2);
    expect(speaking.at(-1)?.angleLeft).toBeLessThan(0.01);
    expect(speaking.slice(90).every(({ neck }) => angleToVisitor(neck) < 0.05)).toBe(true);
  });

  it('faces the visitor when nothing holds its attention', () => {
    const attention = start();
    play(attention, 3, { occupation: 'reading' });

    expect(angleToVisitor(last(play(attention, 3, { occupation: null })))).toBeLessThan(0.01);
  });

  it('never turns further than its neck allows', () => {
    const places = { caret: { x: -9000, y: 9000 }, slot: null, text: { x: 9000, y: -9000 } };
    const seen = [
      ...play(start(), 3, { occupation: 'listening', places }),
      ...play(start(), 3, { occupation: 'reading', places }),
    ];

    const pitches = seen.map(({ neck }) => neck.pitch - VISITOR.pitch);

    expect(Math.max(...seen.map(({ neck }) => Math.abs(neck.yaw - VISITOR.yaw)))).toBeLessThan(0.68);
    expect(Math.max(...pitches)).toBeLessThan(0.46);
    expect(Math.min(...pitches)).toBeGreaterThan(-0.36);
  });

  it('follows a mouse that travels, only when it has nothing else to do', () => {
    const move = (occupation: 'idle' | 'speaking') => {
      const attention = start();
      play(attention, 1, { occupation });
      const seen = Array.from({ length: 60 }, (_, i) =>
        attention.step(FRAME, { ...STAGE, occupation, pointer: { x: 1200 + 5 * i, y: 100 } }),
      );
      return last(seen);
    };

    expect(move('idle').yaw).toBeGreaterThan(VISITOR.yaw + 0.1);
    expect(angleToVisitor(move('speaking'))).toBeLessThan(0.05);
  });

  it('leaves a mouse alone for a while after it has spoken', () => {
    const attention = start();
    play(attention, 2, { occupation: 'speaking' });
    const seen = Array.from({ length: 60 }, (_, i) =>
      attention.step(FRAME, { ...STAGE, pointer: { x: 2000 + 5 * i, y: 420 } }),
    );

    expect(seen.every(({ neck }) => angleToVisitor(neck) < 0.1)).toBe(true);
  });

  it('gets tired of a mouse that never stops', () => {
    const attention = start();
    const yaws = Array.from({ length: 60 * 20 }, (_, i) => {
      const pointer = { x: 2000 + 50 * Math.sin(i / 5), y: 420 };
      return attention.step(FRAME, { ...STAGE, pointer }).neck.yaw;
    });
    const firstLook = yaws.findIndex((yaw) => yaw > VISITOR.yaw + 0.4);

    expect(firstLook).toBeGreaterThan(0);
    expect(Math.min(...yaws.slice(firstLook))).toBeLessThan(VISITOR.yaw + 0.2);
  });
});
