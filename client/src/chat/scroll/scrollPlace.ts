/** Where the visitor is in the conversation, for what the page shows around it. */
export type ScrollPlace = {
  /** An answer came, or grew, since they scrolled up. */
  hasUnseenAnswer: boolean;
  /** They read more than half a page above the last answer: the head makes room for the text. */
  isFarAbove: boolean;
  /** They scrolled up, and the last question is under the page or an answer came since. */
  needsWayDown: boolean;
};

export const AT_LAST_ANSWER: ScrollPlace = { hasUnseenAnswer: false, isFarAbove: false, needsWayDown: false };

/** How far from the end a visitor has read everything. */
const AT_END_TOLERANCE = 8; // px

type Sight = {
  distanceToEnd: number;
  /** Where the last exchange starts, from the top of the page. */
  exchangeTop: number;
  /** The visitor scrolled up: an answer that grows also takes its end away, without a move of theirs. */
  isAbove: boolean;
  pageHeight: number;
};

export function nextPlace(place: ScrollPlace, { distanceToEnd, exchangeTop, isAbove, pageHeight }: Sight): ScrollPlace {
  const isAtEnd = distanceToEnd <= AT_END_TOLERANCE;
  // a long answer read from its question is far from its end, and not far from the question
  const isFar = distanceToEnd > pageHeight / 2 && exchangeTop > pageHeight / 2;
  const hasUnseenAnswer = place.hasUnseenAnswer && isAbove && !isAtEnd;
  return {
    hasUnseenAnswer,
    // until the end: a head that came back earlier would cover the line that they read on their way down
    isFarAbove: !isAtEnd && (place.isFarAbove || (isAbove && isFar)),
    needsWayDown: isAbove && (exchangeTop >= pageHeight || hasUnseenAnswer),
  };
}

export const isSamePlace = (one: ScrollPlace, other: ScrollPlace): boolean =>
  one.hasUnseenAnswer === other.hasUnseenAnswer &&
  one.isFarAbove === other.isFarAbove &&
  one.needsWayDown === other.needsWayDown;
