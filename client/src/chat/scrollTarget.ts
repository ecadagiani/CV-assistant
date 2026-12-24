type FollowPlace = {
  /** The position of the end of the conversation. */
  end: number;
  /** Where the last exchange starts, from the top of the conversation. */
  exchangeTop: number;
  /** What stays free above an exchange shown from its start: the head and the top line cover it. */
  spaceAbove: number;
};

/** The nearer of the end and the start of the last exchange, which stands under the band. */
export const followTarget = ({ end, exchangeTop, spaceAbove }: FollowPlace): number =>
  Math.max(0, Math.min(end, exchangeTop - spaceAbove));

type TextPlace = {
  /** Where the text ends. */
  bottom: number;
  /** The height where a text can be read, under the head. */
  readableHeight: number;
  /** Where each exchange starts, from the first one to the last. */
  tops: readonly number[];
};

/**
 * What is missing under the text for the conversation to start, under the head, on a whole exchange: the first one from
 * which everything fits. Nothing when the last exchange alone does not fit: it is read from its start.
 */
export function freeSpaceUnder({ bottom, readableHeight, tops }: TextPlace): number {
  const start = tops.find((top) => bottom - top <= readableHeight);
  return start === undefined ? 0 : readableHeight - (bottom - start);
}
