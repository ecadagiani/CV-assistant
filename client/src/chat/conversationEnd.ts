import type { RefObject } from 'react';

import { useAtomValue } from 'jotai';
import { useEffect, useEffectEvent, useState } from 'react';

import type { AnswerMessage } from 'src/store/exchanges';

import { currentExchangeState } from 'src/store/exchanges';

type ElementRef = RefObject<HTMLElement | null>;

/** The visitor scrolled up to read. */
type Departure = {
  /** The last answer when they left. */
  answer: AnswerMessage | undefined;
  /** The exchange that they left: a new question forgets the departure, as the page scrolls to it. */
  exchangeId: string | undefined;
  /** They came back to the last question, and read down from there: its end may still be far. */
  isBack: boolean;
  /** They went far enough for the page to give its whole height to what they read. */
  isFar: boolean;
};

/** The distance to the end of a visitor who has read everything. */
const AT_END_TOLERANCE = 8; // px

const distanceToEnd = ({ clientHeight, scrollHeight, scrollTop }: HTMLElement): number =>
  scrollHeight - clientHeight - scrollTop;

/** Whether the end and the last question are more than half a screen away. A long answer read from its question is not. */
function isFarFromEnd(list: HTMLElement, currentExchange: HTMLElement | null): boolean {
  const half = list.clientHeight / 2;
  const exchangeTop = (currentExchange?.getBoundingClientRect().top ?? Infinity) - list.getBoundingClientRect().top;
  return distanceToEnd(list) > half && exchangeTop > half;
}

/**
 * Tells how far the visitor is from the last answer.
 * It reads each scroll after useCreateContextChatScroll, which says whether they left: call it after that hook. The
 * distance is not enough: an answer that grows under the page takes its end away without a move of the visitor.
 */
export function useConversationEnd(
  listRef: ElementRef,
  currentExchangeRef: ElementRef,
  isFollowingRef: RefObject<boolean>,
) {
  const exchange = useAtomValue(currentExchangeState);
  const answer = exchange?.answers.at(-1);
  const exchangeId = exchange?.id;
  const [lastDeparture, setDeparture] = useState<Departure | null>(null);
  const departure = lastDeparture?.exchangeId === exchangeId ? lastDeparture : null;

  const readScroll = useEffectEvent((list: HTMLElement) => {
    const isBack = isFollowingRef.current;
    if (distanceToEnd(list) <= AT_END_TOLERANCE || (isBack && !departure?.isFar)) {
      setDeparture(null);
      return;
    }
    // not less far before the end: the head would come over the line that they read on their way down
    const isFar = departure?.isFar === true || isFarFromEnd(list, currentExchangeRef.current);
    if (departure?.isBack === isBack && departure.isFar === isFar) return;
    setDeparture({ answer: departure?.isBack === false ? departure.answer : answer, exchangeId, isBack, isFar });
  });

  useEffect(
    function watchScroll() {
      const list = listRef.current;
      if (!list) return undefined;
      const onScroll = () => {
        readScroll(list);
      };
      list.addEventListener('scroll', onScroll, { passive: true });
      return () => {
        list.removeEventListener('scroll', onScroll);
      };
    },
    [listRef],
  );

  const isAway = departure !== null && !departure.isBack;
  const hasLeftEnd = departure?.isFar ?? false;
  const hasUnseenAnswer = isAway && departure.answer !== answer;

  return {
    /** Takes the visitor for back at the last answer: the page is about to scroll to it. */
    forgetDeparture: () => {
      setDeparture(null);
    },
    /** True once the visitor is far above the last answer; false only when they are at its end (8 px). */
    hasLeftEnd,
    /** An answer came, or grew, since the visitor scrolled up: a streamed one is a new object, with the same id. */
    hasUnseenAnswer,
    /** The last question is under the visible part, or something came there: a key leads to it. */
    needsWayDown: isAway && (hasLeftEnd || hasUnseenAnswer),
  };
}
