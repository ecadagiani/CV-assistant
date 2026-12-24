/**
 * Where the squares and the items of the timeline stand, in pixels from its top. No DOM: the heights of the items come in.
 *
 * One month is one square, and the months go down without a hole, the most recent first; only a long time without any
 * event is skipped. The items go down beside them, and an item is much higher than a month. So each one has a bracket
 * along its months, and a line from there to its date.
 *
 * The layout looks for the smallest months that keep every item beside its own.
 */
import type { Month } from 'src/utils/eventPeriod';

import { yearOf } from 'src/utils/eventPeriod';

import type { ItemSize, PlacedItem } from './placeItems';
import type { TimelineItem } from './timelineItems';

import { ITEM_GAP, longestDetour, placeItems } from './placeItems';

/** The heights that a month can have, with the space under its square. All the months have the same one. */
const PITCHES = [14, 15, 16, 17, 18];
const CELL_GAP = 2;
/** The side of the squares of the highest months. */
export const MAX_CELL_SIZE = Math.max(...PITCHES) - CELL_GAP;
/** The smaller squares over the current month of an event that goes on. */
export const FADING_CELLS = [6, 4, 2];
const SKIP_HEIGHT = 32;
/** The longest way from the oldest month of an item down to its date that still reads as "in front of". */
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
  /** The top of each skipped stretch of time. */
  skipTops: readonly number[];
};

type Career = {
  /** Its most recent month goes on: smaller squares stand over it. */
  isGoingOn: boolean;
  items: readonly TimelineItem[];
  sizes: ReadonlyMap<string, ItemSize>;
  stretches: readonly (readonly Month[])[];
};

/** The middle of the square of a month. */
export const middleOf = ({ cellSize, monthTops }: Pick<TimelineLayout, 'cellSize' | 'monthTops'>, month: Month) =>
  (monthTops.get(month) ?? 0) + Math.floor(cellSize / 2);

/** The layout for one height of a month. */
function layoutWith(pitch: number, { isGoingOn, items, sizes, stretches }: Career): TimelineLayout {
  const cellSize = pitch - CELL_GAP;
  const monthTops = new Map<Month, number>();
  const skipTops: number[] = [];
  const placed: PlacedItem[] = [];
  let rowTop = isGoingOn ? FADING_CELLS.length * pitch : 0;
  let freeTop = 0;

  for (const [index, stretch] of stretches.entries()) {
    if (index > 0) {
      skipTops.push(rowTop);
      rowTop += SKIP_HEIGHT;
    }
    const own = items
      .filter(({ last }) => stretch.includes(last))
      .map((item) => ({ ...item, size: sizes.get(item.id) ?? { dateMiddle: 0, height: 0 } }));
    // the skipped time is as high as the items above it need: those under it start in front of their squares
    const highestDate = Math.max(0, ...own.map(({ size }) => size.dateMiddle));
    rowTop = Math.max(rowTop, freeTop + highestDate - Math.floor(cellSize / 2));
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
    freeTop = lowest ? lowest.top + lowest.height + ITEM_GAP : freeTop;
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

/** The layout with the smallest months that keep every item near its own, else the one with the shortest detours. */
export function layoutTimeline(career: Career): TimelineLayout {
  const layouts = PITCHES.map((pitch) => layoutWith(pitch, career));
  return (
    layouts.find(({ items }) => longestDetour(items) <= MAX_DETOUR) ??
    layouts.reduce((best, layout) => (longestDetour(layout.items) < longestDetour(best.items) ? layout : best))
  );
}

/** Each year, and the middle of the square of its most recent month. */
export function toYears(layout: TimelineLayout): { y: number; year: number }[] {
  const months = new Map<number, Month>();
  for (const month of layout.monthTops.keys()) if (!months.has(yearOf(month))) months.set(yearOf(month), month);
  return [...months].map(([year, month]) => ({ y: middleOf(layout, month), year }));
}
