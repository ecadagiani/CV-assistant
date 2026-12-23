/** The cards of the timeline one under the other, each as near as possible to a square of its event. No DOM. */
/** The longest way down of a line that still reads as "in front of": from one square to a card further down. */
export const MAX_DETOUR = 64;
export const CARD_GAP = 14;
/** An event may take its place before one already there when it starts so few months further down: the best is kept. */
const REACHES = [0, 1, 2, 3, 4];

export type CardSize = {
  /** From the top of the card to the middle of its date, where its line arrives. */
  dateMiddle: number;
  height: number;
};

/** A square to which a card can be tied. */
export type Port = {
  /** Its line would go through a square of the other column. */
  isCrossing: boolean;
  /** The middle of the square. */
  y: number;
};

/** A card without a place, with its ports from top to bottom. */
export type WaitingCard = { id: string; ports: readonly Port[] } & CardSize;

export type PlacedCard = {
  /** The height at which the line of the card arrives. */
  dateY: number;
  id: string;
  /** The middle of the square that its line leaves. */
  portY: number;
  top: number;
};

/** `freeTop` is where the next card can start. */
type Placement = { cards: readonly PlacedCard[]; freeTop: number };

const firstPortY = ({ ports }: WaitingCard) => ports[0]?.y ?? 0;
const lastPortY = ({ ports }: WaitingCard) => ports.at(-1)?.y ?? 0;

/** The top of a card in front of its first square: it never stands higher. */
const highestTop = (card: WaitingCard) => firstPortY(card) - card.dateMiddle;

/**
 * The card that comes at `freeTop`, or lower when no event has started there. Among those that can stand there, or
 * within `reach` under it, the one whose event ends first: a longer event can wait, its card goes down along its squares.
 */
function nextCard(cards: readonly WaitingCard[], freeTop: number, reach: number): undefined | WaitingCard {
  const start = Math.max(freeTop, Math.min(...cards.map(highestTop)));
  return cards.filter((card) => highestTop(card) <= start + reach).toSorted((a, b) => lastPortY(a) - lastPortY(b))[0];
}

/**
 * The port of a card that can start at `freeTop`: the nearest to its date there. A line across a square of the other
 * column costs as much as the longest detour. The lines would cross if the port was over the one of the card above, or
 * under the last one of a card that waits.
 */
function choosePort(card: WaitingCard, freeTop: number, portAbove: number, waiting: readonly WaitingCard[]) {
  const lowest = Math.min(...waiting.map(lastPortY));
  const inOrder = card.ports.filter(({ y }) => portAbove <= y && y <= lowest);
  const cost = ({ isCrossing, y }: Port) => Math.abs(y - card.dateMiddle - freeTop) + (isCrossing ? MAX_DETOUR : 0);
  return (inOrder.length > 0 ? inOrder : card.ports).toSorted((a, b) => cost(a) - cost(b))[0];
}

function placeWithin(reach: number, cards: readonly WaitingCard[], start: number): Placement {
  const placed: PlacedCard[] = [];
  let freeTop = start;
  let waiting = cards;
  for (let card = nextCard(waiting, freeTop, reach); card; card = nextCard(waiting, freeTop, reach)) {
    const { dateMiddle, height, id } = card;
    waiting = waiting.filter((other) => other.id !== id);
    const port = choosePort(card, freeTop, placed.at(-1)?.portY ?? 0, waiting);
    if (!port) throw new TypeError(`The item ${id} has no square`);
    const top = Math.max(port.y - dateMiddle, freeTop);
    placed.push({ dateY: top + dateMiddle, id, portY: port.y, top });
    freeTop = top + height + CARD_GAP;
  }
  return { cards: placed, freeTop };
}

/** How far down the line of a card goes. */
const detourOf = ({ dateY, portY }: PlacedCard) => dateY - portY;
export const longestDetour = (cards: readonly PlacedCard[]): number => Math.max(0, ...cards.map(detourOf));
const sumOfDetours = (cards: readonly PlacedCard[]) => cards.reduce((sum, card) => sum + detourOf(card), 0);

/** Places the cards from `start`, in the order that keeps them nearest to their ports. */
export function placeCards(cards: readonly WaitingCard[], start: number, pitch: number): Placement {
  const placements = REACHES.map((nbMonths) => placeWithin(nbMonths * pitch, cards, start));
  return placements.reduce((best, other) => {
    const difference =
      longestDetour(other.cards) - longestDetour(best.cards) || sumOfDetours(other.cards) - sumOfDetours(best.cards);
    return difference < 0 ? other : best;
  });
}
