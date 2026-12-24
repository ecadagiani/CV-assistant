import { describe, expect, it } from 'vitest';

import { mouthMarks, speakingTime } from './speech.ts';

/** The openings of the mouth over a text, said once. */
const openings = (text: string) =>
  mouthMarks(text, 60)
    .slice(0, text.length)
    .map(({ open }) => open);

describe('the time that the head speaks', () => {
  it('is a third of the time that the text takes to read', () => {
    // 238 words a minute, of six signs: 288 signs are read in 12 seconds
    expect(speakingTime('a'.repeat(288))).toBe(4);
    expect(speakingTime('a'.repeat(432))).toBe(6);
  });

  it('is two seconds at least, and eight at most', () => {
    expect(speakingTime('Yes.')).toBe(2);
    expect(speakingTime('a'.repeat(5000))).toBe(8);
  });
});

describe('the movements of the mouth', () => {
  it('open it on the vowels, close it on the lips and at the end', () => {
    expect(openings('Mamba')).toStrictEqual([0, 1, 0, 0, 1]);
    expect(mouthMarks('Mamba', 2).at(-1)).toStrictEqual({ at: 2, open: 0 });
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

  it('stop at the time given, even in the middle of the text', () => {
    const marks = mouthMarks('a'.repeat(500), 4);

    expect(marks.at(-1)).toStrictEqual({ at: 4, open: 0 });
    expect(marks.length).toBeLessThan(60);
  });

  it('go on until that time over a short text', () => {
    const wide = mouthMarks('Ah', 2).filter(({ open }) => open === 1);

    expect(wide.length).toBeGreaterThan(5);
    expect(wide.at(-1)?.at).toBeGreaterThan(1.7);
  });

  it('keep the marks of the beginning when the text grows', () => {
    const text = 'An answer';
    const beginning = (whole: string) => mouthMarks(whole, 4).slice(0, text.length);

    expect(beginning('An answer that goes on')).toStrictEqual(beginning(text));
  });
});
