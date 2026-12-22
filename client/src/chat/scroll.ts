import { useAtomValue } from 'jotai';
import last from 'lodash/last';
import { createContext, useContext, useEffectEvent, useLayoutEffect, useRef } from 'react';

import { messagesState } from 'src/store/messages';
import waitForScrollEnd from 'src/utils/waitForScrollEnd';

type ScrollChatToBottom = (options?: { ignoreNoScroll?: boolean | undefined }) => void;

export const ScrollChatContext = createContext<null | ScrollChatToBottom>(null);

/**
 * Creates the scroll of the conversation: it follows the new messages, and keeps the last one above the bottom of the chat,
 * unless that message has noScroll, like the timeline: the chat stays at its start.
 * @param bottomHeight - The height of what covers the bottom of the conversation: the buttons and the form.
 * @returns the ref of the scrolled element, and the value of ScrollChatContext
 */
export const useCreateContextChatScroll = (bottomHeight: number) => {
  const messageListRef = useRef<HTMLDivElement>(null);
  const messages = useAtomValue(messagesState);

  const scrollChatToBottom: ScrollChatToBottom = ({ ignoreNoScroll = false } = {}) => {
    if (messageListRef.current) {
      if (ignoreNoScroll || !last(messages)?.noScroll) {
        messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      }
    }
  };

  useLayoutEffect(() => {
    const messageList = messageListRef.current;
    if (messageList) {
      if (last(messages)?.noScroll) {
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
      } else {
        // Scroll to the bottom of the chat if the last message does not have noScroll flag
        messageList.scrollTop = messageList.scrollHeight;
      }
    }
  }, [messages]);

  const keepEndVisible = useEffectEvent(() => {
    if (!messageListRef.current) return;
    const { clientHeight, scrollHeight, scrollTop } = messageListRef.current;
    // more than half a screen above the end, the visitor reads an earlier message: leave it in place
    if (scrollHeight - clientHeight - scrollTop < clientHeight / 2) scrollChatToBottom();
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
