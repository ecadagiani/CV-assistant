/** The items of the timeline one under the other, each as near as possible to its months. No DOM. */
export const ITEM_GAP = 14;
/** An item may take its place before one already there when it starts so few months further down: the best is kept. */
const REACHES = [0, 1, 2, 3, 4];
/** Between a line and the end of a bracket that it passes. */
const CLEARANCE = 4;

export type ItemSize = {
  /** From the top of the item to the middle of its first date, where its line arrives. */
  dateMiddle: number;
  height: number;
};

/** An item without a place. Its months go from the middle of its most recent square to the one of its oldest square. */
export type WaitingItem = { id: string; newestY: number; oldestY: number } & ItemSize;

/** `lineY` is the height of the line from its months to its date. */
export type PlacedItem = { lineY: number; top: number } & WaitingItem;

/** How far under its months an item stands. */
const detourOf = ({ lineY, oldestY }: PlacedItem) => Math.max(0, lineY - oldestY);
export const longestDetour = (items: readonly PlacedItem[]): number => Math.max(0, ...items.map(detourOf));
const sumOfDetours = (items: readonly PlacedItem[]) => items.reduce((sum, item) => sum + detourOf(item), 0);

/** Where the bracket of an item ends: under its months when the item stands lower than them. */
export const bracketEnd = ({ lineY, oldestY }: PlacedItem): number => Math.max(oldestY, lineY);
const bracketLength = (item: PlacedItem) => bracketEnd(item) - item.newestY;

/** Whether two brackets need two columns. */
export const isBeside = (a: PlacedItem, b: PlacedItem): boolean =>
  a.newestY <= bracketEnd(b) + CLEARANCE && b.newestY <= bracketEnd(a) + CLEARANCE;

/** Whether the line of an item would go through a bracket nearer to the cards than its own. */
export const isCrossing = (lineY: number, bracket: PlacedItem): boolean =>
  bracket.newestY - CLEARANCE < lineY && lineY < bracketEnd(bracket) + CLEARANCE;

/** The longest brackets first: they choose their column first, so most of them stand the nearest to the squares. */
export const byLength = (a: PlacedItem, b: PlacedItem): number =>
  bracketLength(b) - bracketLength(a) || (a.id < b.id ? -1 : 1);

/** The top of an item in front of its most recent square: it never stands higher. */
const highestTop = ({ dateMiddle, newestY }: WaitingItem) => newestY - dateMiddle;

const placeAt = (item: WaitingItem, top: number): PlacedItem => ({ ...item, lineY: top + item.dateMiddle, top });

/**
 * Every item as high as it can stand. At each place, among those that can stand there or within `reach` under it, the one
 * whose months end first: a longer one can wait, its item goes down along its squares.
 */
function placeHigh(items: readonly WaitingItem[], start: number, reach: number): PlacedItem[] {
  const placed: PlacedItem[] = [];
  let freeTop = start;
  let waiting = items;
  while (waiting.length > 0) {
    const from = Math.max(freeTop, Math.min(...waiting.map(highestTop)));
    const [next] = waiting.filter((item) => highestTop(item) <= from + reach).toSorted((a, b) => a.oldestY - b.oldestY);
    if (!next) break;
    const item = placeAt(next, Math.max(freeTop, highestTop(next)));
    placed.push(item);
    freeTop = item.top + item.height + ITEM_GAP;
    waiting = waiting.filter(({ id }) => id !== next.id);
  }
  return placed;
}

/** How low each item can go while it stays in front of its months, and leaves the next ones the room to do so over `bottom`. */
function toLowestTops(items: readonly PlacedItem[], bottom: number): number[] {
  const tops: number[] = [];
  let limit = bottom;
  for (const { dateMiddle, height, oldestY, top } of items.toReversed()) {
    const lowest = Math.max(top, Math.min(oldestY - dateMiddle, limit - height));
    tops.unshift(lowest);
    limit = lowest - ITEM_GAP;
  }
  return tops;
}

/**
 * Moves an item down along its months when its line should then go through fewer brackets. The columns are not known yet:
 * it counts the shorter brackets, as most of them stand between its own and the cards.
 */
function avoidCrossings(items: readonly PlacedItem[], bottom: number): PlacedItem[] {
  const lowestTops = toLowestTops(items, bottom);
  const moved: PlacedItem[] = [];
  for (const [index, item] of items.entries()) {
    const above = moved.at(-1);
    const highest = Math.max(item.top, above ? above.top + above.height + ITEM_GAP : item.top);
    const shorter = items.filter((other) => other !== item && isBeside(item, other) && byLength(item, other) < 0);
    const nbCrossings = (top: number) => shorter.filter((other) => isCrossing(top + item.dateMiddle, other)).length;
    const [best = highest] = [highest, ...shorter.map((other) => bracketEnd(other) + CLEARANCE - item.dateMiddle)]
      .filter((top) => highest <= top && top <= Math.max(highest, lowestTops[index] ?? highest))
      .toSorted((a, b) => nbCrossings(a) - nbCrossings(b) || a - b);
    moved.push(placeAt(item, best));
  }
  return moved;
}

/** Places the items from `start`, in the order that keeps them nearest to their months, which end at `bottom`. */
export function placeItems(
  items: readonly WaitingItem[],
  { bottom, pitch, start }: { bottom: number; pitch: number; start: number },
): PlacedItem[] {
  const best = REACHES.map((nbMonths) => placeHigh(items, start, nbMonths * pitch)).reduce((kept, other) => {
    const difference = longestDetour(other) - longestDetour(kept) || sumOfDetours(other) - sumOfDetours(kept);
    return difference < 0 ? other : kept;
  });
  const last = best.at(-1);
  return avoidCrossings(best, Math.max(bottom, last ? last.top + last.height : bottom));
}
