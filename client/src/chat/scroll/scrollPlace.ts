/** Where the visitor is in the conversation, for what the page shows around it. */
export type ScrollPlace = {
  /** An answer came, or grew, since they scrolled up. */
  hasUnseenAnswer: boolean;
  /** They read more than half a page above the last answer: the head makes room for the text. */
  isFarAbove: boolean;
  /** They scrolled up, and the last question is below the page, or an answer came since. */
  needsWayDown: boolean;
};

export const AT_LAST_ANSWER: ScrollPlace = { hasUnseenAnswer: false, isFarAbove: false, needsWayDown: false };

/** This close to the end, the visitor has read everything. */
const AT_END_TOLERANCE = 8; // px

type Sight = {
  distanceToEnd: number;
  /** Where the last exchange starts, from the top of the page. */
  exchangeTop: number;
  /** The visitor scrolled up. distanceToEnd alone cannot tell: it also grows with the answer. */
  isAbove: boolean;
  pageHeight: number;
};

export function nextPlace(place: ScrollPlace, { distanceToEnd, exchangeTop, isAbove, pageHeight }: Sight): ScrollPlace {
  const isAtEnd = distanceToEnd <= AT_END_TOLERANCE;
  // at the start of a long answer, the visitor is far from the end, but not from the question
  const isFar = distanceToEnd > pageHeight / 2 && exchangeTop > pageHeight / 2;
  const hasUnseenAnswer = place.hasUnseenAnswer && isAbove && !isAtEnd;
  return {
    hasUnseenAnswer,
    // until the end: on their way down, a head that came back would cover the line that they are reading
    isFarAbove: !isAtEnd && (place.isFarAbove || (isAbove && isFar)),
    needsWayDown: isAbove && (exchangeTop >= pageHeight || hasUnseenAnswer),
  };
}

/** The place of a visitor who reads above while an answer comes, or grows. */
export const withUnseenAnswer = (place: ScrollPlace): ScrollPlace => ({
  ...place,
  hasUnseenAnswer: true,
  needsWayDown: true,
});

export const isSamePlace = (one: ScrollPlace, other: ScrollPlace): boolean =>
  one.hasUnseenAnswer === other.hasUnseenAnswer &&
  one.isFarAbove === other.isFarAbove &&
  one.needsWayDown === other.needsWayDown;
