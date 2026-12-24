/** The brackets between the squares and the items: each one goes along the months of its item, then to its date. No DOM. */
import type { Month } from 'src/utils/eventPeriod';

import type { TimelineLayout } from './layoutTimeline';
import type { PlacedItem } from './placeItems';
import type { TimelineItem } from './timelineItems';

import { MAX_CELL_SIZE, middleOf } from './layoutTimeline';
import { byLength, isBeside, isCrossing } from './placeItems';

/** The room of the brackets, in pixels, for a wide page and for a phone. */
export type BracketSize = {
  /** Between two brackets side by side. */
  columnGap: number;
  /** From the last bracket to the items. */
  end: number;
  /** The small lines from a bracket to its months. */
  tick: number;
};

export const BRACKET_SIZES = {
  phone: { columnGap: 5, end: 7, tick: 3 },
  wide: { columnGap: 7, end: 12, tick: 4 },
} satisfies Record<string, BracketSize>;

/** Between the squares and the ticks of the nearest bracket. */
const START = 2;
/** On both sides of a line that goes through a bracket: cut there, the bracket does not seem tied to it. */
const CUT = 3;

/** The column of each bracket, from the squares: the one where the fewest lines go through a bracket, then the first one. */
export function toColumns(items: readonly PlacedItem[]): Map<string, number> {
  const columns = new Map<string, number>();
  const placed: PlacedItem[] = [];
  const columnOf = ({ id }: PlacedItem) => columns.get(id) ?? 0;
  for (const item of items.toSorted(byLength)) {
    const beside = placed.filter((other) => isBeside(item, other));
    const nbCrossings = (column: number) =>
      beside.filter((other) =>
        columnOf(other) > column ? isCrossing(item.lineY, other) : isCrossing(other.lineY, item),
      ).length;
    const [best = 0] = Array.from({ length: beside.length + 1 }, (_, column) => column)
      .filter((column) => beside.every((other) => columnOf(other) !== column))
      .toSorted((a, b) => nbCrossings(a) - nbCrossings(b) || a - b);
    columns.set(item.id, best);
    placed.push(item);
  }
  return columns;
}

/**
 * The columns that the page keeps for the brackets, from the months alone: one more than the items of the busiest month,
 * as a bracket also goes down to its item.
 */
function toNbKeptColumns(items: readonly TimelineItem[]): number {
  const nbItemsIn = (month: Month) => items.filter(({ first, last }) => first <= month && month <= last).length;
  return Math.min(items.length, Math.max(0, ...items.map(({ last }) => nbItemsIn(last))) + 1);
}

/** The parts of a vertical line that the lines of other items leave. */
function toParts(top: number, bottom: number, cuts: readonly number[]): [top: number, bottom: number][] {
  const parts: [number, number][] = [];
  let start = top;
  for (const cut of cuts.toSorted((a, b) => a - b)) {
    if (cut - CUT > start) parts.push([start, cut - CUT]);
    start = Math.max(start, cut + CUT);
  }
  if (bottom >= start) parts.push([start, bottom]);
  return parts;
}

export type Brackets = {
  paths: readonly { id: string; path: string }[];
  /**
   * With the side of a square, the same one for any layout of the same months. The width of the cards comes from it,
   * their height from their width, and the layout from their height: else the page could change without end.
   */
  width: number;
};

/** A bracket has a tick at both ends of a period, or at each of the steps of a list. */
export function toBrackets(items: readonly TimelineItem[], layout: TimelineLayout, size: BracketSize): Brackets {
  const columns = toColumns(layout.items);
  const columnOf = ({ id }: PlacedItem) => columns.get(id) ?? 0;
  const room = Math.max(0, toNbKeptColumns(items) - 1) * size.columnGap;
  const width = START + size.tick + room + size.end + MAX_CELL_SIZE - layout.cellSize;
  // a layout that needs more columns than those of the page draws them closer
  const lastColumn = Math.max(0, ...columns.values());
  const columnGap = lastColumn * size.columnGap > room ? Math.floor(room / lastColumn) : size.columnGap;
  const tick = Math.min(size.tick, columnGap - 1);
  const half = Math.floor(layout.cellSize / 2);

  const paths = layout.items.map((placed) => {
    const { id, lineY } = placed;
    const item = items.find((other) => other.id === id);
    const months = item?.type === 'steps' ? item.steps.map(({ period }) => period.last) : [];
    // in front of the same square, the tick and the line to the date are one line
    const ticks = [placed.newestY, ...months.map((month) => middleOf(layout, month)), placed.oldestY].map((y) =>
      Math.abs(y - lineY) <= half ? lineY : y,
    );
    const cuts = layout.items
      .filter((other) => columnOf(other) < columnOf(placed) && isCrossing(other.lineY, placed))
      .map((other) => other.lineY);
    // a line of 1 px is sharp between two whole pixels
    const x = START + size.tick + columnOf(placed) * columnGap + 0.5;
    // under the line of another item, a tick would read as a part of it
    const freeTicks = [...new Set(ticks)].filter((y) => cuts.every((cut) => Math.abs(cut - y) >= CUT));
    const spine = toParts(Math.min(...ticks), Math.max(...ticks, lineY), cuts);
    const path = [
      ...spine.map(([top, bottom]) => `M${x} ${top + 0.5}V${bottom + 0.5}`),
      ...freeTicks.map((y) => `M${x - tick} ${y + 0.5}H${x}`),
      `M${x} ${lineY + 0.5}H${width}`,
    ].join('');
    return { id, path };
  });
  return { paths, width };
}
