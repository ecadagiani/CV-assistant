/** Turns a text into movements of the mouth. */

const LETTERS_PER_SECOND = 14;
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

/** The movements of the mouth over a text; the last mark closes it. */
export function mouthMarks(text: string, maxDuration: number): MouthMark[] {
  const marks: MouthMark[] = [];
  let at = 0;
  for (const sign of text
    .toLowerCase()
    .normalize('NFD')
    .replaceAll(/\p{Mn}/gu, '')) {
    if (at >= maxDuration) break;
    const pause = PAUSES.find(([signs]) => signs.includes(sign))?.[1];
    const opening = OPENINGS.find(([letters]) => letters.test(sign))?.[1] ?? OTHER_SIGN;
    marks.push({ at, open: pause ? 0 : opening });
    at += pause ?? 1 / LETTERS_PER_SECOND;
  }
  return [...marks, { at: Math.min(at, maxDuration), open: 0 }];
}
