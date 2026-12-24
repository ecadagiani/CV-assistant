/** The header, the line that makes it a table, and the start of a row. */
const FIRST_LINES = 3;

/**
 * Removes the start of a table from the end of a text being written: before its first row, it would show as a paragraph
 * full of bars, then as a header whose columns change sides.
 */
export function dropTableStart(text: string): string {
  const lines = text.trimEnd().split('\n');
  const start = lines.findLastIndex((line) => !/^\s*\|/.test(line)) + 1;
  return lines.length - start < FIRST_LINES ? lines.slice(0, start).join('\n') : text;
}
