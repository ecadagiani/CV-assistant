/**
 * The scroll of the conversation.
 * Its target is the end of the text, above the replies and the form. When the last exchange is longer than the page, it
 * is the start of this exchange: the answer grows under the page, and no line that is read moves. Until the first
 * question, it is the top of the page.
 * The chat follows this target up and down, when a message comes or grows, and when the text or the list changes its
 * size. It leaves the visitor where they scroll to, above the target or under it, and a new size of the window keeps in
 * place what they read there. One exception: a new width can leave above the question a visitor who has just started to
 * read down from it, and the chat then goes back to the question.
 * It follows again once they are back at the target, ask something, or change the conversation, and when the page asks
 * for the last exchange (showCurrentExchange), like the contact form when it opens.
 * scrollMode.ts tells the moves of the visitor from the others, scrollTarget.ts computes the target, listGeometry.ts
 * measures the page, and anchor.ts holds the text in place.
 */
import { useAtomValue } from 'jotai';
import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';

import type { ChatMessage } from 'src/store/messages';

import { isArrivalState } from 'src/store/arrival';
import { currentExchangeState } from 'src/store/exchanges';
import { shownMessagesState } from 'src/store/messages';
import { observeSizes } from 'src/utils/observeSizes';

import type { Anchor } from './anchor';
import type { ScrollMode, TargetedPosition } from './scrollMode';

import { getAnchor, restoreAnchor } from './anchor';
import { getScrollPaddings, getScrollPosition, getTop, makeFreeSpace } from './listGeometry';
import { AT_TARGET_TOLERANCE, readScroll } from './scrollMode';
import { followTarget } from './scrollTarget';

/** What the rest of the page asks of the conversation. */
export type ChatScroll = {
  /**
   * Puts the focus on the last exchange, or on the conversation as long as it has none, for a visitor whose button has
   * just left the page. It scrolls nothing.
   */
  focusCurrentExchange: () => void;
  /** Scrolls to the target of the chat, wherever the visitor is. */
  showCurrentExchange: () => void;
};

export const ScrollChatContext = createContext<ChatScroll | null>(null);

type Follow = {
  behavior: ScrollBehavior;
  /** The visitor asks for the target: it is shown wherever they are. */
  isAsked?: boolean;
};

/** Safari has the event since its version 26.2. Before, a scroll has ended once it has not moved for this time. */
const HAS_SCROLL_END = 'onscrollend' in window;
const SCROLL_END_DELAY = 100; // ms

/** The events of a visitor who scrolls the list; a drag of its scrollbar starts with a pointerdown. */
const SCROLL_INPUTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'];

/**
 * Creates the scroll of the conversation.
 * @returns the refs of the scrolled element and of the last exchange in it, who moves the conversation, and the value of
 *   ScrollChatContext
 */
export const useCreateContextChatScroll = () => {
  const messageListRef = useRef<HTMLDivElement>(null);
  const currentExchangeRef = useRef<HTMLElement>(null);
  const messages = useAtomValue(shownMessagesState);
  const isArrival = useAtomValue(isArrivalState);
  const isHistory = !messages.some(({ isOwn, isPast }) => isOwn && !isPast);
  const shownMessages = useRef<ChatMessage[]>([]);
  const modeRef = useRef<ScrollMode>('following');
  /** The visitor did something to the list since the chat last glided, or was asked for its target: a move can be theirs. */
  const hasVisitorInput = useRef(false);
  const lastPosition = useRef<TargetedPosition>({ end: 0, target: 0, top: 0 });
  const lastAnchor = useRef<Anchor | null>(null);

  const getTarget = (list: HTMLElement, end: number): number => {
    if (isArrival) return 0;
    const exchangeTop = currentExchangeRef.current ? getTop(list, currentExchangeRef.current) : Infinity;
    return followTarget({ end, exchangeTop, spaceAbove: getScrollPaddings(list).top });
  };

  const getPosition = (list: HTMLElement): TargetedPosition => {
    const position = getScrollPosition(list);
    return { ...position, target: getTarget(list, position.end) };
  };

  const fitFreeSpace = (messageList: HTMLElement) => {
    if (currentExchangeRef.current) makeFreeSpace(messageList, currentExchangeRef.current, isHistory);
  };

  const readPosition = (messageList: HTMLElement) => {
    const from = lastPosition.current;
    const to = getPosition(messageList);
    const mode = readScroll(modeRef.current, { from, hasVisitorInput: hasVisitorInput.current, to });
    if (mode === null) return;
    lastPosition.current = to;
    modeRef.current = mode;
  };

  /**
   * Reads what the visitor did before the conversation or the page changed, then shows the target if they follow it, or
   * if they asked for it.
   * An instant scroll waits for the smooth one to land: in Chromium, the page ends up to 200 px away from the target
   * when the first interrupts the second.
   */
  const follow = (messageList: HTMLElement, { behavior, isAsked = false }: Follow) => {
    fitFreeSpace(messageList);
    // WebKit has not always sent the event of the last scroll of the visitor yet
    readPosition(messageList);
    if (isAsked) {
      modeRef.current = 'following';
      hasVisitorInput.current = false;
    }
    if (modeRef.current === 'above' || modeRef.current === 'under') return;

    const { target, top } = getPosition(messageList);
    if (Math.abs(target - top) <= AT_TARGET_TOLERANCE) {
      // a smooth scroll with nowhere to go sends no event: the chat would wait for its end, and follow nothing
      modeRef.current = 'following';
      return;
    }
    if (behavior === 'instant' && modeRef.current === 'gliding') return;

    // scrollHeight, not `end`: `end` is computed from two rounded heights. A position past the end makes the browser stop
    // exactly at it
    messageList.scrollTo({ behavior, top: getTarget(messageList, messageList.scrollHeight) });
    if (behavior === 'instant') return;
    hasVisitorInput.current = false;
    modeRef.current = 'gliding';
  };

  const followChange = useEffectEvent(follow);

  const onListScroll = useEffectEvent((messageList: HTMLElement) => {
    readPosition(messageList);
    if (currentExchangeRef.current) lastAnchor.current = getAnchor(messageList, currentExchangeRef.current);
  });

  /** Catches up with what came during a smooth scroll of the chat. */
  const onListScrollEnd = useEffectEvent((messageList: HTMLElement) => {
    // first: Safari can tell the end before the last move, which would pass for one of the visitor once the chat follows
    readPosition(messageList);
    if (modeRef.current === 'gliding') modeRef.current = 'following';
    follow(messageList, { behavior: 'instant' });
  });

  useEffect(function watchVisitorScroll() {
    const messageList = messageListRef.current;
    if (!messageList) return undefined;

    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    let endTimer: number | undefined;
    const onScrollEnd = () => {
      onListScrollEnd(messageList);
    };
    const onScroll = () => {
      onListScroll(messageList);
      if (HAS_SCROLL_END) return;
      window.clearTimeout(endTimer);
      endTimer = window.setTimeout(onScrollEnd, SCROLL_END_DELAY);
    };
    const onInput = (event: Event) => {
      const { target } = event;
      // the keys go to the body as long as nothing has the focus; those typed in the form never scroll the list, except
      // Tab: it can move the focus into the list, and the browser scrolls to show the focused element
      const isForList = target instanceof Node && (messageList.contains(target) || target.contains(messageList));
      const isTab = event instanceof KeyboardEvent && event.key === 'Tab';
      if (isForList || isTab) hasVisitorInput.current = true;
    };
    messageList.addEventListener('scroll', onScroll, options);
    messageList.addEventListener('scrollend', onScrollEnd, options);
    for (const input of SCROLL_INPUTS) document.addEventListener(input, onInput, options);
    return function stopWatchingScroll() {
      listeners.abort();
      window.clearTimeout(endTimer);
    };
  }, []);

  // The replies that come under a streamed answer would cover its last lines, as a keyboard does.
  // Not one observer with the text, which starts later: useConversationEnd has to read the list after this one
  useEffect(function followListHeight() {
    const messageList = messageListRef.current;
    if (!messageList) return undefined;
    return observeSizes([messageList], () => {
      followChange(messageList, { behavior: 'auto' });
    });
  }, []);

  // a picture that loads late, or a timeline that measures its cards before it places them: the text changes its height
  // without a new message. Not the whole content of the list, whose height also changes with --free-space
  const hasExchanges = useAtomValue(currentExchangeState) !== undefined;
  useEffect(
    function followTextHeight() {
      const messageList = messageListRef.current;
      const exchanges = currentExchangeRef.current?.parentElement;
      if (!messageList || !exchanges) return undefined;
      return observeSizes([exchanges], () => {
        followChange(messageList, { behavior: 'instant' });
      });
    },
    [hasExchanges],
  );

  useLayoutEffect(
    function followMessages() {
      const lastMessage = messages.at(-1);
      const isNewConversation = messages[0]?.id !== shownMessages.current[0]?.id;
      const isNewMessage = lastMessage?.id !== shownMessages.current.at(-1)?.id;
      shownMessages.current = messages;

      if (!messageListRef.current) return;
      // Smoothly to a new message (the CSS of the list). At once to a conversation that comes back, and to the next lines
      // of a streamed message, because Chromium ignores the wheel and the touches of the visitor during a smooth scroll
      const isAsked = isNewConversation || (isNewMessage && !!lastMessage?.isOwn);
      const behavior = isNewMessage && !lastMessage?.isPast ? 'auto' : 'instant';
      followChange(messageListRef.current, { behavior, isAsked });
    },
    [messages],
  );

  // a new width gives other lines to the text, and can move the head above it or beside it
  const followResize = useEffectEvent((messageList: HTMLElement, isNewWidth: boolean) => {
    // first: the space left for the former width can be too short for the text to go back to its place
    fitFreeSpace(messageList);
    const isReading = modeRef.current === 'above' || modeRef.current === 'under';
    if (isReading && lastAnchor.current) restoreAnchor(messageList, lastAnchor.current);
    // a move of the chat, or of the browser when the text got shorter: not one of the visitor
    lastPosition.current = getPosition(messageList);
    // the text starts higher beside the head than under it: the same place on the page can be above the question for a
    // visitor who had started to read down from it, and even leave it under the page of a phone that turns.
    // Not at the same width: a keyboard that makes the window shorter takes the head away until it closes
    const { target, top } = lastPosition.current;
    if (isNewWidth && modeRef.current === 'under' && top < target) modeRef.current = 'following';
    follow(messageList, { behavior: 'instant' });
  });

  useEffect(function watchResize() {
    const messageList = messageListRef.current;
    if (!messageList) return undefined;

    let width = messageList.clientWidth;
    const onResize = () => {
      const isNewWidth = messageList.clientWidth !== width;
      width = messageList.clientWidth;
      followResize(messageList, isNewWidth);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const chatScroll: ChatScroll = {
    focusCurrentExchange: () => {
      const target = currentExchangeRef.current ?? messageListRef.current;
      // not before: a press beside the text of a list that does not scroll would keep the focus from the field
      if (target && !target.hasAttribute('tabindex')) target.tabIndex = -1;
      target?.focus({ preventScroll: true });
    },
    showCurrentExchange: () => {
      if (messageListRef.current) follow(messageListRef.current, { behavior: 'auto', isAsked: true });
    },
  };

  return { chatScroll, currentExchangeRef, messageListRef, modeRef };
};

export const useChatScroll = (): ChatScroll => {
  const chatScroll = useContext(ScrollChatContext);
  if (!chatScroll) throw new Error('useChatScroll must be used within ScrollChatContext');
  return chatScroll;
};
