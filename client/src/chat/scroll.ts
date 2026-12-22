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

/** A shorter move is not the visitor's: Chromium moves the position 1 px up when a smooth scroll starts again. */
const MOVE_TOLERANCE = 3; // px

const getScrollPosition = ({ clientHeight, scrollHeight, scrollTop }: HTMLElement): ScrollPosition => ({
  end: scrollHeight - clientHeight,
  top: scrollTop,
});

/**
 * Measures the scroll from one position to another, negative when it goes up. When the content got shorter or longer in
 * between (an image that loads, buttons that leave, a rotation), the browser may have moved it by as much: that part does
 * not count.
 */
function measureScroll(from: ScrollPosition, to: ScrollPosition): number {
  const move = to.top - from.top;
  const growth = to.end - from.end;
  if (Math.sign(move) !== Math.sign(growth)) return move;
  return Math.sign(move) * Math.max(0, Math.abs(move) - Math.abs(growth));
}

/**
 * Creates the scroll of the conversation: it follows the new messages, and keeps the last one above the bottom of the chat,
 * unless that message has noScroll, like the timeline: the chat stays at its start.
 * A visitor who scrolls up to read stays there until they come back to the end, write, or start a new conversation.
 * @param bottomHeight - The height of what covers the bottom of the conversation: the buttons and the form.
 * @returns the ref of the scrolled element, and the value of ScrollChatContext
 */
export const useCreateContextChatScroll = (bottomHeight: number) => {
  const messageListRef = useRef<HTMLDivElement>(null);
  const messages = useAtomValue(messagesState);
  const shownMessages = useRef<ChatMessage[]>([]);
  const isFollowingEnd = useRef(true);
  const lastPosition = useRef<ScrollPosition>({ end: 0, top: 0 });

  const scrollChatToBottom: ScrollChatToBottom = ({ ignoreNoScroll = false } = {}) => {
    if (messageListRef.current) {
      if (ignoreNoScroll || !last(messages)?.noScroll) {
        isFollowingEnd.current = true;
        messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      }
    }
  };

  // The distance to the end is not enough to tell that the visitor left it: the smooth scroll to a new message is far from
  // the end too, and an image that loads moves the end away. The chat itself only scrolls down, so a scroll up is theirs.
  useEffect(function watchVisitorScroll() {
    const messageList = messageListRef.current;
    if (!messageList) return undefined;

    const onScroll = () => {
      const from = lastPosition.current;
      const to = getScrollPosition(messageList);
      const scroll = measureScroll(from, to);
      const distance = to.end - to.top;
      const isAtEnd = distance <= MOVE_TOLERANCE;
      // the short moves of a slow scroll add up
      if (!isAtEnd && to.end === from.end && Math.abs(scroll) <= MOVE_TOLERANCE) return;

      lastPosition.current = to;
      if (isAtEnd || (scroll > MOVE_TOLERANCE && distance < messageList.clientHeight / 2)) {
        isFollowingEnd.current = true;
      } else if (scroll < -MOVE_TOLERANCE) {
        isFollowingEnd.current = false;
      }
    };
    messageList.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      messageList.removeEventListener('scroll', onScroll);
    };
  }, []);

  useLayoutEffect(() => {
    const messageList = messageListRef.current;
    const lastMessage = last(messages);
    const isNewConversation = shownMessages.current.length === 0;
    const isNewMessage = lastMessage?.id !== last(shownMessages.current)?.id;
    shownMessages.current = messages;
    if (isNewConversation || (isNewMessage && lastMessage?.isOwn)) isFollowingEnd.current = true;

    if (messageList) {
      // the content has a new end: the next scroll is compared to it
      lastPosition.current = getScrollPosition(messageList);
      if (lastMessage?.noScroll) {
        // Check if the last message has noScroll flag
        // Wait if scroll is in progress
        waitForScrollEnd(messageList)
          .then(() => {
            // Perform any actions needed after scrolling has stopped
            if (messageListRef.current) messageListRef.current.scrollTop += 30;
          })
          .catch((err: unknown) => {
            console.error('waitForScrollEnd error:', err);
          });
      } else if (isFollowingEnd.current) {
        // Scroll to the bottom of the chat: smoothly to a new message (the CSS of the list), at once to the next lines of
        // a streamed one, because Chromium ignores the wheel and the touches of the visitor during a smooth scroll
        messageList.scrollTo({ behavior: isNewMessage ? 'auto' : 'instant', top: messageList.scrollHeight });
      }
    }
  }, [messages]);

  const keepEndVisible = useEffectEvent(() => {
    if (isFollowingEnd.current) scrollChatToBottom();
  });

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
