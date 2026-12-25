/**
 * Where the squares and the items of the timeline stand, in pixels from the top.
 *
 * A month is one square, most recent first; only a long time without an event is skipped. The items go down beside the
 * squares, and an item is much taller than a month: it drifts away from its own, and a bracket ties it to them.
 * The layout takes the smallest months that keep every item near its own.
 */
import type { Month } from 'src/utils/eventPeriod';

import { yearOf } from 'src/utils/eventPeriod';

import type { ItemSize, PlacedItem } from './placeItems';
import type { TimelineItem } from './timelineItems';

import { freeTopBelow, ITEM_GAP, longestDetour, placeItems } from './placeItems';

/** The heights to try for a month, the gap under its square included. All the months of a page share one. */
const PITCHES = [14, 15, 16, 17, 18];
const CELL_GAP = 2;
/** The side of the largest square. */
export const MAX_CELL_SIZE = Math.max(...PITCHES) - CELL_GAP;
/** The sides of the squares that thin out above the current month of an ongoing career. */
const THINNING_SIDES = [6, 4, 2];
const SKIP_HEIGHT = 32;
/** How far an item's date can sit below its oldest month and still look level with it. */
const MAX_DETOUR = 48;

export type TimelineLayout = {
  /** The side of a square. */
  cellSize: number;
  height: number;
  /** From top to bottom. */
  items: readonly PlacedItem[];
  /** The top of the square of each month. */
  monthTops: ReadonlyMap<Month, number>;
  pitch: number;
  /** The top of each gap that stands for a skipped time. */
  skipTops: readonly number[];
};

type Career = {
  /** The page starts with the current month, under the squares that thin out. */
  isOngoing: boolean;
  items: readonly Pick<TimelineItem, 'first' | 'id' | 'last'>[];
  sizes: ReadonlyMap<string, ItemSize>;
  /** The months of the page, most recent first, cut at each skipped time. */
  stretches: readonly (readonly Month[])[];
};

/** Where the squares stand. */
type Squares = Pick<TimelineLayout, 'cellSize' | 'monthTops'>;

/** The middle of the square of a month. */
export const middleOf = ({ cellSize, monthTops }: Squares, month: Month): number =>
  (monthTops.get(month) ?? 0) + Math.floor(cellSize / 2);

/** The layout for one height of a month. */
function layoutWith(pitch: number, { isOngoing, items, sizes, stretches }: Career): TimelineLayout {
  const cellSize = pitch - CELL_GAP;
  const monthTops = new Map<Month, number>();
  const skipTops: number[] = [];
  const placed: PlacedItem[] = [];
  let rowTop = isOngoing ? THINNING_SIDES.length * pitch : 0;
  let freeTop = 0;

  for (const [index, stretch] of stretches.entries()) {
    if (index > 0) {
      skipTops.push(rowTop);
      rowTop += SKIP_HEIGHT;
    }
    const own = items
      .filter(({ last }) => stretch.includes(last))
      .map((item) => ({ ...item, size: sizes.get(item.id) ?? { dateMiddle: 0, height: 0 } }));
    // lowers the stretch until any of its items, placed at `freeTop`, can have its date level with its newest month:
    // `placeItems` only chooses the first one later
    const largestDateMiddle = Math.max(0, ...own.map(({ size }) => size.dateMiddle));
    rowTop = Math.max(rowTop, freeTop + largestDateMiddle - Math.floor(cellSize / 2));
    for (const month of stretch) {
      monthTops.set(month, rowTop);
      rowTop += pitch;
    }
    const waiting = own.map(({ first, id, last, size }) => ({
      ...size,
      id,
      newestY: middleOf({ cellSize, monthTops }, last),
      oldestY: middleOf({ cellSize, monthTops }, first),
    }));
    placed.push(...placeItems(waiting, { bottom: rowTop - CELL_GAP, pitch, start: freeTop }));
    const lowest = placed.at(-1);
    freeTop = lowest ? freeTopBelow(lowest) : freeTop;
  }

  return {
    cellSize,
    height: Math.max(rowTop - CELL_GAP, freeTop - ITEM_GAP, 0),
    items: placed,
    monthTops,
    pitch,
    skipTops,
  };
}

/** The layout with the smallest months that keep every item near its own, else the one that keeps them nearest. */
export function layoutTimeline(career: Career): TimelineLayout {
  const layouts = PITCHES.map((pitch) => layoutWith(pitch, career));
  return (
    layouts.find(({ items }) => longestDetour(items) <= MAX_DETOUR) ??
    layouts.reduce((best, layout) => (longestDetour(layout.items) < longestDetour(best.items) ? layout : best))
  );
}

/** Each year, and the middle of the square of its most recent month. */
export function toYears(squares: Squares): { y: number; year: number }[] {
  const months = new Map<number, Month>();
  for (const month of squares.monthTops.keys()) if (!months.has(yearOf(month))) months.set(yearOf(month), month);
  return [...months].map(([year, month]) => ({ y: middleOf(squares, month), year }));
}

/** The squares that thin out above the current month, nearest first, each in the middle of its cell. */
export function toThinningSquares({ cellSize, monthTops, pitch }: { pitch: number } & Squares) {
  const [currentMonthTop = 0] = monthTops.values();
  return THINNING_SIDES.map((side, index) => {
    const margin = (cellSize - side) / 2;
    return { left: margin, side, top: currentMonthTop - (index + 1) * pitch + margin };
  });
}
