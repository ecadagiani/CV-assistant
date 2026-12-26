/** Stacks the items of the timeline, each as near as possible to its months. */

export const ITEM_GAP = 14;
/**
 * How far below the next free place an item can stand and still come next, in months. No distance suits every career:
 * `placeItems` tries them all, and keeps the stack that stands nearest to its months.
 */
const REACHES = [0, 1, 2, 3, 4];
/** Between a line and the end of a bracket that it clears. */
const CLEARANCE = 4;

export type ItemSize = {
  /** From the top of the item to the middle of its first date, where its line arrives. */
  dateMiddle: number;
  height: number;
};

/** An item without a place yet. Its months run from the middle of its newest square to the middle of its oldest one. */
export type WaitingItem = { id: string; newestY: number; oldestY: number } & ItemSize;

/** `lineY` is where the line from its months to its date stands. */
export type PlacedItem = { lineY: number; top: number } & WaitingItem;

/** How far the line of an item stands below its months. */
const detourOf = ({ lineY, oldestY }: PlacedItem) => Math.max(0, lineY - oldestY);
export const longestDetour = (items: readonly PlacedItem[]): number => Math.max(0, ...items.map(detourOf));
const sumOfDetours = (items: readonly PlacedItem[]) => items.reduce((sum, item) => sum + detourOf(item), 0);

/** The bottom of a bracket: it goes on below the months of an item that stands lower. */
export const bracketEnd = ({ lineY, oldestY }: PlacedItem): number => Math.max(oldestY, lineY);
const bracketLength = (item: PlacedItem) => bracketEnd(item) - item.newestY;

/** Whether two brackets need two columns. */
export const isBeside = (a: PlacedItem, b: PlacedItem): boolean =>
  a.newestY <= bracketEnd(b) + CLEARANCE && b.newestY <= bracketEnd(a) + CLEARANCE;

/** Whether a line at this height goes through a bracket that stands between its own and the items. */
export const isCrossing = (lineY: number, bracket: PlacedItem): boolean =>
  bracket.newestY - CLEARANCE < lineY && lineY < bracketEnd(bracket) + CLEARANCE;

/** The longest brackets first: they get the columns nearest to the squares. */
export const byLength = (a: PlacedItem, b: PlacedItem): number =>
  bracketLength(b) - bracketLength(a) || (a.id < b.id ? -1 : 1);

/** The date of an item never stands above its newest square. */
const highestTop = ({ dateMiddle, newestY }: WaitingItem) => newestY - dateMiddle;

export const freeTopBelow = ({ height, top }: PlacedItem): number => top + height + ITEM_GAP;

const placeAt = (item: WaitingItem, top: number): PlacedItem => ({ ...item, lineY: top + item.dateMiddle, top });

/**
 * Puts every item as high as it can stand. Among those that can take the next free place, or one within `reach` below
 * it, the one that started last comes next: on the way down, its months run out first, while an older one can wait and
 * still stand beside its own.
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
    freeTop = freeTopBelow(item);
    waiting = waiting.filter(({ id }) => id !== next.id);
  }
  return placed;
}

/** How low each item can go and stay level with its months, leaving room above `bottom` for the next ones. */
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
 * Moves an item down along its months when its line then goes through fewer brackets. The columns are not known yet, so
 * the shorter brackets count as the ones in the way: most of them end up between its own and the items.
 */
function avoidCrossings(items: readonly PlacedItem[], bottom: number): PlacedItem[] {
  const lowestTops = toLowestTops(items, bottom);
  const moved: PlacedItem[] = [];
  for (const [index, item] of items.entries()) {
    const above = moved.at(-1);
    const highest = Math.max(item.top, above ? freeTopBelow(above) : item.top);
    const shorter = items.filter((other) => other !== item && isBeside(item, other) && byLength(item, other) < 0);
    const countCrossings = (top: number) => shorter.filter((other) => isCrossing(top + item.dateMiddle, other)).length;
    const [best = highest] = [highest, ...shorter.map((other) => bracketEnd(other) + CLEARANCE - item.dateMiddle)]
      .filter((top) => highest <= top && top <= Math.max(highest, lowestTops[index] ?? highest))
      .toSorted((a, b) => countCrossings(a) - countCrossings(b) || a - b);
    moved.push(placeAt(item, best));
  }
  return moved;
}

/** Stacks the items from `start`, in the order that keeps them nearest to their months, which end at `bottom`. */
export function placeItems(
  items: readonly WaitingItem[],
  { bottom, pitch, start }: { bottom: number; pitch: number; start: number },
): PlacedItem[] {
  const best = REACHES.map((monthCount) => placeHigh(items, start, monthCount * pitch)).reduce((kept, other) => {
    const difference = longestDetour(other) - longestDetour(kept) || sumOfDetours(other) - sumOfDetours(kept);
    return difference < 0 ? other : kept;
  });
  const last = best.at(-1);
  return avoidCrossings(best, Math.max(bottom, last ? last.top + last.height : bottom));
}
