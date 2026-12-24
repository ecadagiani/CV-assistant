import type { Point, Rect } from 'src/headEngine/types';

/** The room of the text in a field, and the size of its font, in pixels. */
export type TextField = { fontSize: number } & Rect;

/** How many characters are on the last line, in a field that breaks its lines after a space or a hyphen. */
function lastLineLength(text: string, longestLine: number): number {
  let length = 0;
  for (const word of text.slice(text.lastIndexOf('\n') + 1).split(/(?<=[ -])/)) {
    if (length + word.trimEnd().length > longestLine) length = 0;
    length += word.length;
    // a word longer than a line, such as an address, breaks anywhere
    if (word.trimEnd().length > longestLine) length = ((length - 1) % longestLine) + 1;
  }
  return Math.min(length, longestLine);
}

/** Where the text ends in its field. The font is monospaced: its characters are half as wide as its size. */
export function caretPoint({ fontSize, height, width, x, y }: TextField, text: string): Point {
  const characterWidth = fontSize / 2;
  const length = lastLineLength(text, Math.floor(width / characterWidth));
  return { x: x + length * characterWidth, y: y + height - 1.5 * fontSize };
}
