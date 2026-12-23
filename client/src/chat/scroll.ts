import { useAtomValue } from 'jotai';
import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';

import type { ChatMessage } from 'src/store/messages';

import { isArrivalState } from 'src/store/arrival';
import { messageStateWithContent } from 'src/store/messages';

import { followTarget, freeRoomUnder } from './scrollTarget';

type ScrollChatToBottom = () => void;

export const ScrollChatContext = createContext<null | ScrollChatToBottom>(null);

type ScrollPosition = {
  /** The position of the end: how far the content scrolls. */
  end: number;
  top: number;
};

/** The browser rounds the position and the heights: 1 px is neither a move nor a distance to the target. */
const POSITION_TOLERANCE = 1; // px
/**
 * The distance to the target of a visitor who comes back to it: a zoomed-out Chromium can stop them 1.33 px above the
 * end. Only for a move down: a slow scroll up can move by 2 px at a time, and each chunk of a stream would undo it.
 */
const BACK_AT_TARGET_TOLERANCE = 2; // px

/** The events of a visitor who scrolls the list; a drag of its scrollbar starts with a pointerdown. */
const SCROLL_INPUTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'];

const getScrollPosition = ({ clientHeight, scrollHeight, scrollTop }: HTMLElement): ScrollPosition => ({
  end: scrollHeight - clientHeight,
  top: scrollTop,
});

/** What the head covers at the top of the list, and what stays free under its last line: the styles give both. */
function getScrollPaddings(list: HTMLElement): { above: number; under: number } {
  const { scrollPaddingBottom, scrollPaddingTop } = getComputedStyle(list);
  return { above: parseFloat(scrollPaddingTop) || 0, under: parseFloat(scrollPaddingBottom) || 0 };
}

/** Where an element of the list starts, from the top of the conversation. */
const getTop = (list: HTMLElement, element: Element): number =>
  element.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;

/** Gives the styles --free-room, which lets a short conversation start on a whole exchange: see freeRoomUnder. */
function makeFreeRoom(list: HTMLElement, currentExchange: HTMLElement): void {
  const tops: number[] = [];
  for (let exchange: Element | null = currentExchange; exchange; exchange = exchange.previousElementSibling)
    tops.unshift(getTop(list, exchange));
  const { above, under } = getScrollPaddings(list);
  const bottom = getTop(list, currentExchange) + currentExchange.getBoundingClientRect().height;
  const freeRoom = freeRoomUnder({ bottom, room: list.clientHeight - above - under, tops });
  list.style.setProperty('--free-room', `${String(Math.floor(freeRoom))}px`);
}

/**
 * Creates the scroll of the conversation: it follows the new messages, up to its target, the nearer of two positions.
 * The end keeps the last line above the replies and the form. The start of the last exchange keeps an answer longer than
 * the page on its question: its text grows under the page, and a line that is read does not move.
 * The page starts at its top as long as the visitor has asked nothing.
 * A visitor who scrolls up to read stays there until they come back to the target, write, or start a new conversation,
 * or until another form opens, like the contact form: it scrolls to the target on purpose (ChatForm).
 * @param listHeight - The height of the list: it changes with the replies and the form under it, and with the keyboard.
 * @returns the refs of the scrolled element and of the last exchange in it, whether the chat follows its target, and the
 *   value of ScrollChatContext
 */
export const useCreateContextChatScroll = (listHeight: number) => {
  const messageListRef = useRef<HTMLDivElement>(null);
  const currentExchangeRef = useRef<HTMLElement>(null);
  const messages = useAtomValue(messageStateWithContent);
  const isArrival = useAtomValue(isArrivalState);
  const shownMessages = useRef<ChatMessage[]>([]);
  const isFollowingRef = useRef(true);
  /** The visitor did something to the list since the last smooth scroll of the chat: a move up can be theirs. */
  const hasVisitorInput = useRef(false);
  const lastPosition = useRef<ScrollPosition>({ end: 0, top: 0 });

  const getTarget = (list: HTMLElement, end: number): number => {
    if (isArrival) return 0;
    const exchangeTop = currentExchangeRef.current ? getTop(list, currentExchangeRef.current) : Infinity;
    return followTarget({ end, exchangeTop, roomAbove: getScrollPaddings(list).above });
  };

  const scrollChatToBottom: ScrollChatToBottom = () => {
    const messageList = messageListRef.current;
    if (!messageList) return;
    isFollowingRef.current = true;
    hasVisitorInput.current = false;
    // the browser stops at the end, which has decimals that scrollHeight and clientHeight do not give
    messageList.scrollTop = getTarget(messageList, messageList.scrollHeight);
  };

  /**
   * Compares the position to the last one known: the visitor who moves up leaves the target, until they are back at it,
   * or past it.
   * The distance to the target is not enough to tell that they left it: the smooth scroll to a new message is far from
   * it too, and an image that loads moves it away. The browser also moves the content up by itself, when an image loads
   * or when the content gets shorter: only a visitor who did something to the list can leave the target, and not by a
   * move up that comes with a shorter content.
   */
  const readVisitorScroll = useEffectEvent((messageList: HTMLElement) => {
    const from = lastPosition.current;
    const to = getScrollPosition(messageList);
    const distance = getTarget(messageList, to.end) - to.top;
    const isAtTarget = distance <= (to.top > from.top ? BACK_AT_TARGET_TOLERANCE : POSITION_TOLERANCE);
    // the short moves of a slow scroll add up
    if (!isAtTarget && to.end === from.end && Math.abs(to.top - from.top) <= POSITION_TOLERANCE) return;

    lastPosition.current = to;
    const isContentShorter = to.end < from.end;
    if (isAtTarget) isFollowingRef.current = true;
    else if (to.top < from.top - POSITION_TOLERANCE && !isContentShorter && hasVisitorInput.current)
      isFollowingRef.current = false;
  });

  /**
   * Reads what the visitor did before the conversation changed, then shows the target if they follow it. Only down: a
   * visitor who reads the rest of a long answer is past the target, and nothing pulls them back.
   */
  const follow = useEffectEvent((messageList: HTMLElement, behavior: ScrollBehavior, isAsked: boolean) => {
    if (currentExchangeRef.current) makeFreeRoom(messageList, currentExchangeRef.current);
    // WebKit has not always sent the event of the last scroll of the visitor yet
    readVisitorScroll(messageList);
    if (isAsked) isFollowingRef.current = true;
    const top = getTarget(messageList, messageList.scrollHeight);
    if (!isFollowingRef.current || top - messageList.scrollTop <= POSITION_TOLERANCE) return;
    if (behavior === 'auto') hasVisitorInput.current = false;
    messageList.scrollTo({ behavior, top });
  });

  useEffect(function watchVisitorScroll() {
    const messageList = messageListRef.current;
    if (!messageList) return undefined;

    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    const readScroll = () => {
      readVisitorScroll(messageList);
    };
    const onInput = (event: Event) => {
      const { target } = event;
      // after a click in the list, its keys go to the body; those typed in the form never scroll it, except Tab: it can
      // move the focus into the list, and the browser scrolls to show the focused element
      const isForList = target instanceof Node && (messageList.contains(target) || target.contains(messageList));
      const isTab = event instanceof KeyboardEvent && event.key === 'Tab';
      if (isForList || isTab) hasVisitorInput.current = true;
    };
    messageList.addEventListener('scroll', readScroll, options);
    for (const input of SCROLL_INPUTS) document.addEventListener(input, onInput, options);
    return () => {
      listeners.abort();
    };
  }, []);

  // a picture without a declared size, such as the captures of a company, pushes the end away when it loads. Not the
  // one of MessageImage, which takes its place before it loads: its declared size must be the real one
  useEffect(function followPictures() {
    const messageList = messageListRef.current;
    if (!messageList) return undefined;

    const onLoad = () => {
      const { end, top } = getScrollPosition(messageList);
      // an icon with a fixed size moves nothing: a scroll for it would cancel the one that the visitor starts
      if (end - top > POSITION_TOLERANCE) follow(messageList, 'auto', false);
    };
    // a load event does not bubble: only the capture phase shows it to the list
    messageList.addEventListener('load', onLoad, { capture: true });
    return () => {
      messageList.removeEventListener('load', onLoad, { capture: true });
    };
  }, []);

  useLayoutEffect(
    function followMessages() {
      const lastMessage = messages.at(-1);
      const isNewConversation = shownMessages.current.length === 0;
      const isNewMessage = lastMessage?.id !== shownMessages.current.at(-1)?.id;
      shownMessages.current = messages;

      if (!messageListRef.current) return;
      // Smoothly to a new message (the CSS of the list), at once to the next lines of a streamed one, because Chromium
      // ignores the wheel and the touches of the visitor during a smooth scroll
      const isAsked = isNewConversation || (isNewMessage && !!lastMessage?.isOwn);
      follow(messageListRef.current, isNewMessage ? 'auto' : 'instant', isAsked);
    },
    [messages],
  );

  // a narrower page makes the text longer
  useEffect(function followWidth() {
    const onResize = () => {
      if (messageListRef.current) follow(messageListRef.current, 'instant', false);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // the replies of a streamed answer come after its text, and would cover its last lines
  useLayoutEffect(
    function followListHeight() {
      if (messageListRef.current) follow(messageListRef.current, 'auto', false);
    },
    [listHeight],
  );

  return {
    currentExchangeRef,
    isFollowingRef,
    messageListRef,
    scrollChatContextValue: scrollChatToBottom,
  };
};

export const useScrollChatToBottom = (): ScrollChatToBottom => {
  const scrollChatToBottom = useContext(ScrollChatContext);
  if (!scrollChatToBottom) throw new Error('useScrollChatToBottom must be used within ScrollChatContext');
  return scrollChatToBottom;
};
