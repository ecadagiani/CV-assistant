/** Turns a text into movements of the mouth. */
import { clamp } from '../math';

const CHARACTERS_SPOKEN_PER_SECOND = 14;
/** Silent reading: 238 words a minute (Brysbaert, 2019), of six characters each, space included. */
const CHARACTERS_READ_PER_SECOND = 24;
/** The head speaks for this share of the reading time, then lets the visitor read. */
const SHARE_OF_READING = 1 / 3;
/** In seconds. */
const SPEAKING_TIME = { longest: 8, shortest: 2 };
const PAUSES: readonly (readonly [stops: string, seconds: number])[] = [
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
const OTHER_CHARACTER = 0.06;

/** From the second `at` on, the mouth is open by `open`, from 0 to 1. */
export type MouthMark = { at: number; open: number };

/** In seconds. */
export const speakingTime = (text: string): number =>
  clamp((text.length / CHARACTERS_READ_PER_SECOND) * SHARE_OF_READING, SPEAKING_TIME.shortest, SPEAKING_TIME.longest);

/** The movements of the mouth for this many seconds: a short text is said again, and the last mark closes the mouth. */
export function mouthMarks(text: string, duration: number): MouthMark[] {
  const characters = Array.from(
    `${text} `
      .toLowerCase()
      .normalize('NFD')
      .replaceAll(/\p{Mn}/gu, ''),
  );
  const marks: MouthMark[] = [];
  let at = 0;
  while (at < duration) {
    const character = characters[marks.length % characters.length] ?? ' ';
    const pause = PAUSES.find(([stops]) => stops.includes(character))?.[1];
    const opening = OPENINGS.find(([letters]) => letters.test(character))?.[1] ?? OTHER_CHARACTER;
    marks.push({ at, open: pause ? 0 : opening });
    at += pause ?? 1 / CHARACTERS_SPOKEN_PER_SECOND;
  }
  return [...marks, { at: duration, open: 0 }];
}
