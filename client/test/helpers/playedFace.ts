/** A face that a test plays frame after frame, without a clock nor an image. */
import type { Face, FaceFrame, FaceStage } from '../../src/head/face/index.ts';
import type { HeadInput } from '../../src/head/types.ts';

import { createFace } from '../../src/head/face/index.ts';
import { HEAD_INPUT } from './headInput.ts';
import { seededRandom } from './seededRandom.ts';

export const FRAME = 1 / 60;
export const SPEECH = {
  id: 'a',
  isGreeting: false,
  text: 'A long answer that takes some time to say, from the first word to the last one, and to read as well. '.repeat(
    2,
  ),
};
export const STAGE: FaceStage = { focus: { center: { x: 1100, y: 420 }, size: 500 }, input: HEAD_INPUT, pointer: null };
export const ON_THE_BROW = { isTouch: false, place: { x: 1100, y: 300 } };

export function play(
  face: Face,
  seconds: number,
  input: Partial<HeadInput> = {},
  pointer: FaceStage['pointer'] = null,
) {
  const seen: FaceFrame[] = [];
  for (let frame = 0; frame < Math.max(1, Math.round(seconds / FRAME)); frame++) {
    seen.push(face.step(FRAME, { ...STAGE, input: { ...HEAD_INPUT, ...input }, pointer }));
  }
  return seen;
}
export const start = () => createFace(seededRandom(1));
/** A face that has already arrived. */
export function arrived() {
  const face = start();
  face.skipArrival();
  return face;
}
export const last = (frames: readonly FaceFrame[]) => {
  const frame = frames.at(-1);
  if (!frame) throw new Error('no frame was played');
  return frame;
};
