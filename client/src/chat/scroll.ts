import { useAtomValue } from 'jotai';
import last from 'lodash/last';
import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';

import type { ChatMessage } from 'src/store/messages';

import { messagesState } from 'src/store/messages';
import waitForScrollEnd from 'src/utils/waitForScrollEnd';

type ScrollChatToBottom = (options?: { ignoreNoScroll?: boolean | undefined }) => void;

export const ScrollChatContext = createContext<null | ScrollChatToBottom>(null);

type ScrollPosition = {
  /** The position of the end: how far the content scrolls. */
  end: number;
  top: number;
};

/** The browser rounds the position and the heights: 1 px is neither a move nor a distance to the end. */
const POSITION_TOLERANCE = 1; // px
/**
 * The distance to the end of a visitor who comes back to it: a zoomed-out Chromium can stop them 1.33 px above it.
 * Only for a move down: a slow scroll up can move by 2 px at a time, and each chunk of a stream would undo it.
 */
const BACK_AT_END_TOLERANCE = 2; // px

/** The events of a visitor who scrolls the list; a drag of its scrollbar starts with a pointerdown. */
const SCROLL_INPUTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'];

const getScrollPosition = ({ clientHeight, scrollHeight, scrollTop }: HTMLElement): ScrollPosition => ({
  end: scrollHeight - clientHeight,
  top: scrollTop,
});

/**
 * Creates the scroll of the conversation: it follows the new messages, and keeps the last one above the bottom of the chat,
 * unless that message has noScroll, like the timeline: the chat stays at its start.
 * A visitor who scrolls up to read stays there until they come back to the end, write, or start a new conversation, or
 * until another form opens, like the contact form: it scrolls to the end on purpose (FormTransition).
 * @param bottomHeight - The height of what covers the bottom of the conversation: the buttons and the form.
 * @returns the ref of the scrolled element, and the value of ScrollChatContext
 */
export const useCreateContextChatScroll = (bottomHeight: number) => {
  const messageListRef = useRef<HTMLDivElement>(null);
  const messages = useAtomValue(messagesState);
  const shownMessages = useRef<ChatMessage[]>([]);
  const isFollowingEnd = useRef(true);
  /** The visitor did something to the list since the last smooth scroll of the chat: a move up can be theirs. */
  const hasVisitorInput = useRef(false);
  const lastPosition = useRef<ScrollPosition>({ end: 0, top: 0 });

  const scrollChatToBottom: ScrollChatToBottom = ({ ignoreNoScroll = false } = {}) => {
    if (messageListRef.current) {
      if (ignoreNoScroll || !last(messages)?.noScroll) {
        isFollowingEnd.current = true;
        hasVisitorInput.current = false;
        messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      }
    }
  };

  /**
   * Compares the position to the last one known: the visitor who moves up leaves the end, until they are back at it.
   * The distance to the end is not enough to tell that they left it: the smooth scroll to a new message is far from it
   * too, and an image that loads moves it away. The browser also moves the content up by itself, when an image loads or
   * when the content gets shorter: only a visitor who did something to the list can leave the end, and not by a move up
   * that comes with a shorter content.
   */
  const readVisitorScroll = useEffectEvent((messageList: HTMLElement) => {
    const from = lastPosition.current;
    const to = getScrollPosition(messageList);
    const isAtEnd = to.end - to.top <= (to.top > from.top ? BACK_AT_END_TOLERANCE : POSITION_TOLERANCE);
    // the short moves of a slow scroll add up
    if (!isAtEnd && to.end === from.end && Math.abs(to.top - from.top) <= POSITION_TOLERANCE) return;

    lastPosition.current = to;
    const isContentShorter = to.end < from.end;
    if (isAtEnd) isFollowingEnd.current = true;
    else if (to.top < from.top - POSITION_TOLERANCE && !isContentShorter && hasVisitorInput.current)
      isFollowingEnd.current = false;
  });

  const keepEndVisible = useEffectEvent(() => {
    if (messageListRef.current) readVisitorScroll(messageListRef.current);
    if (isFollowingEnd.current) scrollChatToBottom();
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
      if (end - top > POSITION_TOLERANCE) keepEndVisible();
    };
    // a load event does not bubble: only the capture phase shows it to the list
    messageList.addEventListener('load', onLoad, { capture: true });
    return () => {
      messageList.removeEventListener('load', onLoad, { capture: true });
    };
  }, []);

  useLayoutEffect(
    function followMessages() {
      const messageList = messageListRef.current;
      const lastMessage = last(messages);
      const isNewConversation = shownMessages.current.length === 0;
      const isNewMessage = lastMessage?.id !== last(shownMessages.current)?.id;
      shownMessages.current = messages;

      if (messageList) {
        // WebKit has not always sent the event of the last scroll of the visitor yet
        readVisitorScroll(messageList);
        if (isNewConversation || (isNewMessage && lastMessage?.isOwn)) isFollowingEnd.current = true;

        if (lastMessage?.noScroll) {
          // Check if the last message has noScroll flag
          // Wait if scroll is in progress
          waitForScrollEnd(messageList)
            .then(() => {
              // Perform any actions needed after scrolling has stopped, unless the visitor scrolled up to read
              if (messageListRef.current && isFollowingEnd.current) {
                hasVisitorInput.current = false;
                messageListRef.current.scrollTop += 30;
              }
            })
            .catch((err: unknown) => {
              console.error('waitForScrollEnd error:', err);
            });
        } else if (isFollowingEnd.current) {
          // Scroll to the bottom of the chat: smoothly to a new message (the CSS of the list), at once to the next lines
          // of a streamed one, because Chromium ignores the wheel and the touches of the visitor during a smooth scroll
          if (isNewMessage) hasVisitorInput.current = false;
          messageList.scrollTo({ behavior: isNewMessage ? 'auto' : 'instant', top: messageList.scrollHeight });
        }
      }
    },
    [messages],
  );

  // the buttons of a streamed answer come after its text, and would cover its last lines
  useLayoutEffect(
    function followBottomHeight() {
      keepEndVisible();
    },
    [bottomHeight],
  );

  return {
    messageListRef,
    scrollChatContextValue: scrollChatToBottom,
  };
};

export const useScrollChatToBottom = (): ScrollChatToBottom => {
  const scrollChatToBottom = useContext(ScrollChatContext);
  if (!scrollChatToBottom) throw new Error('useScrollChatToBottom must be used within ScrollChatContext');
  return scrollChatToBottom;
};
