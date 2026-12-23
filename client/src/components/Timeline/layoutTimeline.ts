/**
 * Where the squares and the cards of the timeline stand, in pixels from its top. No DOM: the heights of the cards come in.
 *
 * One month is one square, and the months go down without a hole, the most recent first; only a long time without any
 * event is skipped. The cards go down beside them, and a card is much higher than a month. So each one is tied to one
 * square of its event, its port, by a line that goes down when the card could not stay in front of it.
 *
 * The layout looks for the smallest months that keep every card near its port. No single order of the cards suits every
 * career, so placeCards tries several for each height of a month: the order in which the events start, then others where
 * a short event passes before a longer one that starts a little higher. It keeps the one with the shortest lines.
 */
import type { Month } from 'src/utils/eventPeriod';

import type { CardSize, PlacedCard } from './placeCards';
import type { TimelineItem } from './timelineItems';

import { CARD_GAP, longestDetour, MAX_DETOUR, placeCards } from './placeCards';

/** The heights that a month can have, with the space under its square. All the months have the same one. */
const PITCHES = [12, 13, 14, 15, 16];
const CELL_GAP = 2;
/** The smaller squares over the current month of an event that goes on. */
export const FADING_CELLS = [6, 4, 2];
const SKIP_HEIGHT = 32;

export type TimelineLayout = {
  /** From top to bottom, in the order of their ports, so that the lines do not cross. */
  cards: readonly PlacedCard[];
  /** The side of a square. */
  cellSize: number;
  height: number;
  /** The top of the square of each month. */
  monthTops: ReadonlyMap<Month, number>;
  pitch: number;
  /** The top of each skipped stretch of time. */
  skipTops: readonly number[];
};

/** The items that have a square of this month in this column: the square is cut in as many parts. */
export const itemsAt = (items: readonly TimelineItem[], lane: TimelineItem['lane'], month: Month): TimelineItem[] =>
  items.filter((item) => item.lane === lane && item.cells.some((cell) => cell.month === month));

/** The months where something happened and those in between, most recent first, cut at each long time without any event. */
export function toStretches(items: readonly TimelineItem[], skipMinLength = 3): Month[][] {
  const busyMonths = new Set(items.flatMap(({ cells }) => cells.map(({ month }) => month)));
  const stretches: Month[][] = [];
  for (const month of [...busyMonths].sort((a, b) => b - a)) {
    const stretch = stretches.at(-1);
    const nbEmptyMonths = (stretch?.at(-1) ?? Infinity) - month - 1;
    if (stretch && nbEmptyMonths < skipMinLength)
      stretch.push(...Array.from({ length: nbEmptyMonths + 1 }, (_, index) => month + nbEmptyMonths - index));
    else stretches.push([month]);
  }
  return stretches;
}

/** The squares to which the card of an item can be tied: none that it shares with another item, unless it shares all. */
function toPorts(item: TimelineItem, items: readonly TimelineItem[]) {
  const months = item.cells.map(({ month }) => month);
  const ownMonths = months.filter((month) => itemsAt(items, item.lane, month).length === 1);
  return (ownMonths.length > 0 ? ownMonths : months).map((month) => ({
    isCrossing: item.lane === 'main' && itemsAt(items, 'side', month).length > 0,
    month,
  }));
}

/** The layout for one height of a month. */
function layoutWith(
  pitch: number,
  items: readonly TimelineItem[],
  stretches: readonly Month[][],
  sizes: ReadonlyMap<string, CardSize>,
): TimelineLayout {
  const cellSize = pitch - CELL_GAP;
  const middle = Math.floor(cellSize / 2);
  const monthTops = new Map<Month, number>();
  const skipTops: number[] = [];
  const placed: PlacedCard[] = [];
  let waiting = items.map((item) => ({ id: item.id, ports: toPorts(item, items), size: sizes.get(item.id) }));
  let rowTop = items.some(({ cells }) => cells[0]?.kind === 'now') ? FADING_CELLS.length * pitch : 0;
  let freeTop = 0;

  for (const [index, stretch] of stretches.entries()) {
    if (index > 0) {
      skipTops.push(rowTop);
      rowTop += SKIP_HEIGHT;
    }
    // an event is whole in one stretch, but the steps of a group can be in several: its card goes with the first ones
    const months = new Set(stretch);
    const isHere = ({ month }: { month: Month }) => months.has(month);
    const own = waiting.filter(({ ports }) => ports.some(isHere));
    waiting = waiting.filter((card) => !own.includes(card));

    // the skipped time is as high as the cards above it need: the ones under it start in front of their squares
    const highestDate = Math.max(0, ...own.map(({ size }) => size?.dateMiddle ?? 0));
    rowTop = Math.max(rowTop, freeTop + highestDate - middle);
    for (const month of stretch) {
      monthTops.set(month, rowTop);
      rowTop += pitch;
    }
    const placement = placeCards(
      own.map(({ id, ports, size }) => ({
        dateMiddle: size?.dateMiddle ?? 0,
        height: size?.height ?? 0,
        id,
        ports: ports
          .filter(isHere)
          .map(({ isCrossing, month }) => ({ isCrossing, y: (monthTops.get(month) ?? 0) + middle })),
      })),
      freeTop,
      pitch,
    );
    placed.push(...placement.cards);
    freeTop = placement.freeTop;
  }

  return {
    cards: placed,
    cellSize,
    height: Math.max(rowTop - CELL_GAP, freeTop - CARD_GAP, 0),
    monthTops,
    pitch,
    skipTops,
  };
}

/** The layout with the smallest months that keep every card near its port, else the one with the shortest detours. */
export function layoutTimeline(
  items: readonly TimelineItem[],
  stretches: readonly Month[][],
  sizes: ReadonlyMap<string, CardSize>,
): TimelineLayout {
  const layouts = PITCHES.map((pitch) => layoutWith(pitch, items, stretches, sizes));
  return (
    layouts.find(({ cards }) => longestDetour(cards) <= MAX_DETOUR) ??
    layouts.reduce((best, layout) => (longestDetour(layout.cards) < longestDetour(best.cards) ? layout : best))
  );
}
