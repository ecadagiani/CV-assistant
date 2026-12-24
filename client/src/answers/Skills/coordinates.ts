/** Where the skills of a card stand, and the lines between them, counted in columns and rows. */
import type { SkillCategory, SkillItem } from '@cv-assistant/contract/payloads.ts';

export type Position = { column: number; row: number };

/** `B2` is the second column of the second row. */
export const toPosition = (cell: string): Position => ({
  column: cell.charCodeAt(0) - 'A'.charCodeAt(0),
  row: Number(cell.slice(1)) - 1,
});

/** The order of reading: row by row, from left to right. */
export const byPosition = (a: Position, b: Position): number => a.row - b.row || a.column - b.column;

export type PlacedSkill = {
  /** The other skill of the cell, which a press shows in place of `face`. */
  back: SkillItem | undefined;
  cell: string;
  face: SkillItem;
  isFlipped: boolean;
  /** The skill that gives its name to the card. */
  isMain: boolean;
  position: Position;
};

/** The skills of a card in the order of reading, each with the side that it shows. */
export const placeSkills = (skills: SkillCategory['skills'], flippedCells: readonly string[]): PlacedSkill[] =>
  Object.entries(skills)
    .map(([cell, { item, variant }]) => {
      const isFlipped = !!variant && flippedCells.includes(cell);
      const [face, back] = isFlipped ? [variant, item] : [item, variant];
      return { back, cell, face, isFlipped, isMain: !!item.highlight, position: toPosition(cell) };
    })
    .toSorted((a, b) => byPosition(a.position, b.position));

export type CellLink = SkillCategory['links'][number];

/** A line from a skill to one of a row below: it spans the rows from `row`, and the columns from `column`. */
export type Line = { across: number; column: number; down: number; goesLeft: boolean; row: number };

export function toLines(links: readonly CellLink[]): Line[] {
  return links.flatMap(({ from, to }) => {
    const [a, b] = [toPosition(from), toPosition(to)];
    const [upper, lower] = a.row < b.row ? [a, b] : [b, a];
    if (upper.row === lower.row) return [];
    return [
      {
        across: Math.abs(lower.column - upper.column),
        column: Math.min(lower.column, upper.column),
        down: lower.row - upper.row,
        goesLeft: lower.column < upper.column,
        row: upper.row,
      },
    ];
  });
}

/** The links that no line can show: both of their skills are on one row. */
export const findLinksInRow = (links: readonly CellLink[]): CellLink[] =>
  links.filter(({ from, to }) => toPosition(from).row === toPosition(to).row);
