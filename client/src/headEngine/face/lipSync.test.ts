import { describe, expect, it } from 'vitest';

import { mouthMarks, speakingTime } from './lipSync';

describe('speakingTime', () => {
  // 238 words a minute, of six signs: 288 signs are read in 12 seconds
  it.each([
    { letters: 288, seconds: 4 },
    { letters: 432, seconds: 6 },
    { letters: 4, seconds: 2 },
    { letters: 5000, seconds: 8 },
  ])('should be $seconds s when the text has $letters letters', ({ letters, seconds }) => {
    expect(speakingTime('a'.repeat(letters))).toBe(seconds);
  });
});

describe('mouthMarks', () => {
  it('should open the mouth on the vowels when it says a word', () => {
    expect(mouthMarks('Mamba', 0.35)).toMatchObject([
      { open: 0 },
      { open: 1 },
      { open: 0 },
      { open: 0 },
      { open: 1 },
      { at: 0.35, open: 0 },
    ]);
  });

  it('should read a letter without its accent when it has one', () => {
    expect(mouthMarks('ÉÀ', 0.1)).toMatchObject([{ open: 0.55 }, { open: 1 }, { open: 0 }]);
  });

  it.each([
    { at: 0.3, sign: '.' },
    { at: 0.17, sign: ',' },
    { at: 0.071, sign: 'b' },
  ])('should wait $at s when the text has a "$sign"', ({ at, sign }) => {
    const [, next] = mouthMarks(`${sign}a`, 1);

    expect(next).toStrictEqual({ at: expect.closeTo(at, 3) as number, open: 1 });
  });

  it('should say the text again when it is shorter than the time given', () => {
    expect(mouthMarks('A', 0.2)).toMatchObject([{ open: 1 }, { open: 0.06 }, { open: 1 }, { at: 0.2, open: 0 }]);
  });
});
