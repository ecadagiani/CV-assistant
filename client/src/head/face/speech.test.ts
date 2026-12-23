import { describe, expect, it } from 'vitest';

import { mouthMarks } from './speech.ts';

const openings = (text: string) => mouthMarks(text, 60).map(({ open }) => open);

describe('the movements of the mouth', () => {
  it('open it on the vowels, close it on the lips and at the end', () => {
    expect(openings('Mamba')).toStrictEqual([0, 1, 0, 0, 1, 0]);
  });

  it('ignore the case and the accents', () => {
    expect(openings('ÉÀ')).toStrictEqual(openings('ea'));
  });

  it('make a longer pause at the end of a sentence than at a comma', () => {
    const [, afterStop] = mouthMarks('.a', 60);
    const [, afterComma] = mouthMarks(',a', 60);
    const [, afterLetter] = mouthMarks('ba', 60);

    expect(afterStop?.at).toBeGreaterThan(afterComma?.at ?? 0);
    expect(afterComma?.at).toBeGreaterThan(afterLetter?.at ?? 0);
  });

  it('stop at the longest time allowed', () => {
    const marks = mouthMarks('a'.repeat(500), 4);

    expect(marks.at(-1)).toStrictEqual({ at: 4, open: 0 });
    expect(marks.length).toBeLessThan(60);
  });

  it('keep the marks of the beginning when the text grows', () => {
    const short = mouthMarks('An answer', 4);

    expect(mouthMarks('An answer that goes on', 4).slice(0, short.length - 1)).toStrictEqual(short.slice(0, -1));
  });

  it('do nothing for an empty text', () => {
    expect(mouthMarks('', 4)).toStrictEqual([{ at: 0, open: 0 }]);
  });
});
