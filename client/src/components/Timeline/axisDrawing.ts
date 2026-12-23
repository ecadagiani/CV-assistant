/** What stands on the left of the cards: a square for each month, and the lines from the squares to the cards. No DOM. */
import { yearOf } from 'src/utils/eventPeriod';

import type { TimelineLayout } from './layoutTimeline';
import type { PlacedCard } from './placeCards';
import type { Lane, MonthCell, TimelineItem } from './timelineItems';

import { FADING_CELLS, itemsAt } from './layoutTimeline';

/** The room of the lines, in pixels, for a wide page and for a phone. */
export type AxisSize = { laneGap: number; linkWidth: number };

export const AXIS_SIZES = {
  phone: { laneGap: 4, linkWidth: 12 },
  wide: { laneGap: 6, linkWidth: 24 },
} satisfies Record<string, AxisSize>;

/** As wide as the largest square: the cards keep their width, whatever the height of a month. */
const LANE_WIDTH = 14;
/** Between the parts of a square that several events share, and between a square and its line. */
const SMALL_GAP = 2;
/** Between two lines that go down side by side, when there is room for it. */
const LINE_GAP = 4;
/** Closer than this, they read as one line. */
const MIN_LINE_GAP = 2;

const LANES: Record<Lane, number> = { main: 0, side: 1 };

const laneX = (lane: Lane, { laneGap }: AxisSize) => LANES[lane] * (LANE_WIDTH + laneGap);

export const axisWidth = (size: AxisSize): number => laneX('side', size) + LANE_WIDTH + size.linkWidth;

export type Square = { height: number; kind: MonthCell['kind']; width: number; x: number; y: number };

/** The stroke of a hollow square is drawn on both sides of its edge: half a pixel further in, it stays inside. */
const toSquare = (kind: Square['kind'], x: number, y: number, width: number, height: number): Square =>
  kind === 'study'
    ? { height: height - 1, kind, width: width - 1, x: x + 0.5, y: y + 0.5 }
    : { height, kind, width, x, y };

/** The squares of an item, and the smaller ones that thin out over the current month when it goes on. */
export function toSquares(
  item: TimelineItem,
  items: readonly TimelineItem[],
  { cellSize, monthTops, pitch }: TimelineLayout,
  size: AxisSize,
): Square[] {
  const x = laneX(item.lane, size);
  return item.cells.flatMap(({ kind, month }) => {
    const top = monthTops.get(month) ?? 0;
    const sharers = itemsAt(items, item.lane, month);
    const height = Math.floor((cellSize - SMALL_GAP * (sharers.length - 1)) / sharers.length);
    const square = toSquare(kind, x, top + sharers.indexOf(item) * (height + SMALL_GAP), cellSize, height);
    if (kind !== 'now' || item.type !== 'period') return [square];
    const fading = FADING_CELLS.map((side, index) => {
      const margin = (cellSize - side) / 2;
      return toSquare(item.event.kind ?? 'work', x + margin, top - (index + 1) * pitch + margin, side, side);
    });
    return [...fading, square];
  });
}

/** The line from the square of a card to its date: it goes down on the way when the card stands lower. */
export type Line = { id: string; path: string };

/**
 * The lines of the cards. Those that go down at the same height do it side by side, the first one nearest to the cards,
 * so that they do not cross, but for a few pixels between two cards tied to the same month. A large font makes the cards
 * so high that these lines have no room left: none is drawn then, since a card would seem tied to the squares of the
 * others.
 */
export function toLines(items: readonly TimelineItem[], layout: TimelineLayout, size: AxisSize): Line[] {
  const { cards, cellSize } = layout;
  const end = axisWidth(size);
  // in front of its square, even a little higher or lower, a card needs no detour
  const goesDown = ({ dateY, portY }: PlacedCard) => dateY - portY >= cellSize / 2;
  const ranks: number[] = [];
  for (const [index, card] of cards.entries()) {
    const above = cards[index - 1];
    ranks.push(goesDown(card) && above && above.dateY > card.portY ? (ranks[index - 1] ?? 0) + 1 : 0);
  }
  const lineGap = Math.min(LINE_GAP, Math.floor((size.linkWidth - LINE_GAP) / (Math.max(0, ...ranks) + 1)));

  return cards.flatMap((card, index) => {
    const lane = items.find(({ id }) => id === card.id)?.lane ?? 'main';
    const start = laneX(lane, size) + cellSize + SMALL_GAP;
    // a line of 1 px is sharp between two whole pixels
    const [dateY, portY] = [card.dateY + 0.5, card.portY + 0.5];
    if (!goesDown(card)) return [{ id: card.id, path: `M${start} ${dateY}H${end}` }];
    if (lineGap < MIN_LINE_GAP) return [];
    const x = end - LINE_GAP - (ranks[index] ?? 0) * lineGap - 0.5;
    return [{ id: card.id, path: `M${start} ${portY}H${x}V${dateY}H${end}` }];
  });
}

/** Each year, and the middle of the square of its most recent month. */
export function toYears({ cellSize, monthTops }: TimelineLayout): { y: number; year: number }[] {
  const tops = new Map<number, number>();
  for (const [month, top] of monthTops) {
    if (!tops.has(yearOf(month))) tops.set(yearOf(month), top);
  }
  return [...tops].map(([year, top]) => ({ y: top + Math.floor(cellSize / 2), year }));
}
