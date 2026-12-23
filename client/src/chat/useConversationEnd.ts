import type { RefObject } from 'react';

import { useAtomValue } from 'jotai';
import { useEffect, useEffectEvent, useState } from 'react';

import type { AnswerMessage } from 'src/store/exchanges';

import { currentExchangeState } from 'src/store/exchanges';
import { observeSizes } from 'src/utils/observeSizes';

import type { ScrollMode } from './scrollMode';

import { getOffset, getScrollPosition } from './listGeometry';

type ElementRef = RefObject<HTMLElement | null>;

type ConversationEnd = {
  currentExchangeRef: ElementRef;
  listRef: ElementRef;
  modeRef: RefObject<ScrollMode>;
};

/** The visitor scrolled up to read. */
type Departure = {
  /** The last answer when they left. */
  answer: AnswerMessage | undefined;
  /** The exchange that they left: a new question forgets the departure, as the page scrolls to it. */
  exchangeId: string | undefined;
  /** They came back to the last question, and read down from there: its end may still be far. */
  isBack: boolean;
  /** The last question is under the visible part. */
  isExchangeBelow: boolean;
  /** They went far enough for the page to give its whole height to what they read. */
  isFar: boolean;
};

/** The distance to the end of a visitor who has read everything. */
const AT_END_TOLERANCE = 8; // px

const isSameDeparture = (one: Departure, other: Departure): boolean =>
  one.answer === other.answer &&
  one.exchangeId === other.exchangeId &&
  one.isBack === other.isBack &&
  one.isExchangeBelow === other.isExchangeBelow &&
  one.isFar === other.isFar;

/** Where the end and the last exchange are, for what the visitor sees. */
function readPlaces(list: HTMLElement, currentExchange: HTMLElement | null) {
  const { clientHeight } = list;
  const { end, top } = getScrollPosition(list);
  const distanceToEnd = end - top;
  const exchangeTop = currentExchange ? getOffset(list, currentExchange) : Infinity;
  return {
    isAtEnd: distanceToEnd <= AT_END_TOLERANCE,
    isExchangeBelow: exchangeTop >= clientHeight,
    // a long answer read from its question is far from its end, and not far from the last question
    isFar: distanceToEnd > clientHeight / 2 && exchangeTop > clientHeight / 2,
  };
}

/**
 * Tells how far the visitor is from the last answer.
 * Call it after useCreateContextChatScroll, whose listeners must come first: they say whether the visitor left. The
 * distance is not enough: an answer that grows under the page takes its end away without a move of the visitor.
 */
export function useConversationEnd({ currentExchangeRef, listRef, modeRef }: ConversationEnd) {
  const exchange = useAtomValue(currentExchangeState);
  const answer = exchange?.answers.at(-1);
  const exchangeId = exchange?.id;
  const [lastDeparture, setDeparture] = useState<Departure | null>(null);
  const departure = lastDeparture?.exchangeId === exchangeId ? lastDeparture : null;

  const readPlace = useEffectEvent(() => {
    if (!listRef.current) return;
    const { isAtEnd, isExchangeBelow, isFar } = readPlaces(listRef.current, currentExchangeRef.current);
    const isBack = modeRef.current !== 'above';
    const wasAway = departure?.isBack === false;
    const next: Departure = {
      // at the end, they have seen the last answer, also when a few pixels keep the page from following it
      answer: wasAway && !isAtEnd ? departure.answer : answer,
      exchangeId,
      isBack,
      isExchangeBelow,
      // not less far before the end: the head would come over the line that they read on their way down
      isFar: !isAtEnd && (departure?.isFar === true || (!isBack && isFar)),
    };
    setDeparture((previous) => {
      if (isBack && !next.isFar) return null;
      return previous && isSameDeparture(previous, next) ? previous : next;
    });
  });

  useEffect(
    function watchPlace() {
      const list = listRef.current;
      if (!list) return undefined;
      const onChange = () => {
        readPlace();
      };
      list.addEventListener('scroll', onChange, { passive: true });
      // a larger list can show everything, without a scroll
      const stopObserving = observeSizes([list], onChange);
      return () => {
        list.removeEventListener('scroll', onChange);
        stopObserving();
      };
    },
    [listRef],
  );

  const isAway = departure !== null && !departure.isBack;
  const hasUnseenAnswer = isAway && departure.answer !== answer;

  return {
    /** Takes the visitor for back at the last answer: the page is about to scroll to it. */
    forgetDeparture: () => {
      setDeparture(null);
    },
    /** For the head. True once the visitor is far above the last answer; false only when they are at its end (8 px). */
    hasLeftEnd: departure?.isFar ?? false,
    /** An answer came, or grew, since the visitor scrolled up: a streamed one is a new object, with the same id. */
    hasUnseenAnswer,
    /** For the way down. The last question is under the visible part, or something came since the visitor scrolled up. */
    needsWayDown: isAway && (departure.isExchangeBelow || hasUnseenAnswer),
  };
}
