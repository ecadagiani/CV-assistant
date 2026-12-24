/** Its header, the line that makes it a table and gives a side to each column, and the start of a row. */
const FIRST_LINES = 3;

/**
 * Removes, from the end of a text being written, a table that has fewer than three lines: it would show as a paragraph
 * full of bars, then with a header that changes sides.
 */
export function dropTableStart(text: string): string {
  const lines = text.trimEnd().split('\n');
  const start = lines.findLastIndex((line) => !/^\s*\|/.test(line)) + 1;
  return lines.length - start < FIRST_LINES ? lines.slice(0, start).join('\n') : text;
}
