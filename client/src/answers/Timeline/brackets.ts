/** The brackets between the squares and the items: each runs along the months of its item, with a line to its date. */
import type { Month } from 'src/utils/eventPeriod';

import type { TimelineLayout } from './layoutTimeline';
import type { PlacedItem } from './placeItems';
import type { TimelineItem } from './timelineItems';

import { MAX_CELL_SIZE, middleOf } from './layoutTimeline';
import { byLength, isBeside, isCrossing } from './placeItems';

/** The space that the brackets take, in pixels, on a wide page or on a phone. */
export type BracketSize = {
  /** Between two brackets side by side. */
  columnGap: number;
  /** From the last column to the items. */
  end: number;
  /** The length of the small lines from a bracket to its months. */
  tick: number;
};

export const BRACKET_SIZES = {
  phone: { columnGap: 5, end: 7, tick: 3 },
  wide: { columnGap: 7, end: 12, tick: 4 },
} satisfies Record<string, BracketSize>;

/** Between the squares and the ticks of the nearest bracket. */
const START = 2;
/** A bracket is cut this far on both sides of the line of another item, or the two would look connected. */
const CUT = 3;

/** The column of each bracket, counted from the squares: the first one where the fewest lines go through a bracket. */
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
 * How many columns the page keeps for the brackets, from the months alone: as many as the items of the busiest month,
 * and one more, since a bracket can go on below its months.
 */
function toNbKeptColumns(items: readonly TimelineItem[]): number {
  const nbItemsIn = (month: Month) => items.filter(({ first, last }) => first <= month && month <= last).length;
  return Math.min(items.length, Math.max(0, ...items.map(({ last }) => nbItemsIn(last))) + 1);
}

/** What is left of a vertical line once it is cut. */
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
   * Added to the side of a square, it depends on the months alone. If it followed the layout, the two would keep
   * changing each other: the cards take the width that is left, and the layout comes from their heights.
   */
  width: number;
};

/** Draws the brackets, with a tick at both ends and at each step of a list. */
export function toBrackets(
  items: readonly TimelineItem[],
  layout: Pick<TimelineLayout, 'cellSize' | 'items' | 'monthTops'>,
  size: BracketSize,
): Brackets {
  const columns = toColumns(layout.items);
  const columnOf = ({ id }: PlacedItem) => columns.get(id) ?? 0;
  const columnsWidth = Math.max(0, toNbKeptColumns(items) - 1) * size.columnGap;
  const width = START + size.tick + columnsWidth + size.end + MAX_CELL_SIZE - layout.cellSize;
  // a layout that needs more columns than the page keeps draws them closer
  const lastColumn = Math.max(0, ...columns.values());
  const columnGap = lastColumn * size.columnGap > columnsWidth ? Math.floor(columnsWidth / lastColumn) : size.columnGap;
  const tick = Math.min(size.tick, columnGap - 1);
  const half = Math.floor(layout.cellSize / 2);

  const paths = layout.items.map((placed) => {
    const { id, lineY } = placed;
    const item = items.find((other) => other.id === id);
    const stepMonths = item?.type === 'steps' ? item.steps.map(({ period }) => period.last) : [];
    // a tick level with the same square as the date line merges into it
    const ticks = [placed.newestY, ...stepMonths.map((month) => middleOf(layout, month)), placed.oldestY].map((y) =>
      Math.abs(y - lineY) <= half ? lineY : y,
    );
    const cuts = layout.items
      .filter((other) => columnOf(other) < columnOf(placed) && isCrossing(other.lineY, placed))
      .map((other) => other.lineY);
    // a line of 1 px is sharp on a half pixel
    const x = START + size.tick + columnOf(placed) * columnGap + 0.5;
    // a tick too close to the line of another item would read as part of it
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
