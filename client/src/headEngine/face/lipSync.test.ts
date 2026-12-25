import { describe, expect, it } from 'vitest';

import { mouthMarks, speakingTime } from './lipSync';

describe('speakingTime', () => {
  // 238 words a minute, of six characters each: 288 characters are read in 12 seconds
  it.each([
    { characters: 288, seconds: 4 },
    { characters: 432, seconds: 6 },
    { characters: 4, seconds: 2 },
    { characters: 5000, seconds: 8 },
  ])('should be $seconds s when the text has $characters characters', ({ characters, seconds }) => {
    expect(speakingTime('a'.repeat(characters))).toBe(seconds);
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
    { at: 0.3, character: '.' },
    { at: 0.17, character: ',' },
    { at: 0.071, character: 'b' },
  ])('should wait $at s when the text has a "$character"', ({ at, character }) => {
    const [, next] = mouthMarks(`${character}a`, 1);

    expect(next).toStrictEqual({ at: expect.closeTo(at, 3) as number, open: 1 });
  });

  it('should say the text again when it is shorter than the time given', () => {
    expect(mouthMarks('A', 0.2)).toMatchObject([{ open: 1 }, { open: 0.06 }, { open: 1 }, { at: 0.2, open: 0 }]);
  });
});
