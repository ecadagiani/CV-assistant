type LastExchange = {
  /** The position of the end of the conversation. */
  end: number;
  /** Where the last exchange starts, from the top of the conversation. */
  exchangeTop: number;
  /** What the head and the top line cover. */
  spaceAbove: number;
};

/**
 * Where the chat shows the last exchange: at the end of the conversation, or at the start of the exchange when it is
 * longer than the page. Its answer then grows under the page, and no line that is read moves.
 */
export const computeTarget = ({ end, exchangeTop, spaceAbove }: LastExchange): number =>
  Math.max(0, Math.min(end, exchangeTop - spaceAbove));

type Text = {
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
export function computeFreeSpace({ bottom, readableHeight, tops }: Text): number {
  const start = tops.find((top) => bottom - top <= readableHeight);
  return start === undefined ? 0 : readableHeight - (bottom - start);
}
