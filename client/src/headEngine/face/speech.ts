/** Turns a text into movements of the mouth. */
import { clamp } from '../math';

const LETTERS_PER_SECOND = 14;
/** How fast a text is read in silence: 238 words a minute (Brysbaert, 2019), of six signs with their space. */
const SIGNS_READ_PER_SECOND = 24;
/** The head speaks for this share of the time that the text takes to read: then it lets the visitor read. */
const SHARE_OF_READING = 1 / 3;
/** In seconds. */
const SPEAKING_TIME = { longest: 8, shortest: 2 };
const PAUSES: readonly (readonly [marks: string, seconds: number])[] = [
  ['.!?\n', 0.3],
  [',;:', 0.17],
];
/** How wide each letter opens the mouth, from 0 to 1. */
const OPENINGS: readonly (readonly [letters: RegExp, opening: number])[] = [
  [/a/, 1],
  [/o/, 0.82],
  [/e/, 0.55],
  [/\d/, 0.5],
  [/[iuy]/, 0.42],
  [/[bmp]/, 0],
  [/[a-z]/, 0.2],
];
const OTHER_SIGN = 0.06;

/** From `at` on, in seconds, the mouth is open by `open`, from 0 to 1. */
export type MouthMark = { at: number; open: number };

/** How long the head speaks for a text, in seconds. */
export const speakingTime = (text: string): number =>
  clamp((text.length / SIGNS_READ_PER_SECOND) * SHARE_OF_READING, SPEAKING_TIME.shortest, SPEAKING_TIME.longest);

/** The movements of the mouth over a text, said again until this time if it is short; the last mark closes the mouth. */
export function mouthMarks(text: string, duration: number): MouthMark[] {
  const signs = Array.from(
    `${text} `
      .toLowerCase()
      .normalize('NFD')
      .replaceAll(/\p{Mn}/gu, ''),
  );
  const marks: MouthMark[] = [];
  let at = 0;
  while (at < duration) {
    const sign = signs[marks.length % signs.length] ?? ' ';
    const pause = PAUSES.find(([stops]) => stops.includes(sign))?.[1];
    const opening = OPENINGS.find(([letters]) => letters.test(sign))?.[1] ?? OTHER_SIGN;
    marks.push({ at, open: pause ? 0 : opening });
    at += pause ?? 1 / LETTERS_PER_SECOND;
  }
  return [...marks, { at: duration, open: 0 }];
}
