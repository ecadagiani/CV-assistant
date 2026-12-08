import { useAtomValue } from 'jotai';
import { last } from 'lodash';
import { createContext, useCallback, useContext, useLayoutEffect, useRef } from 'react';

import { messagesState } from 'src/store/messages';

import useWaitForScrollEnd from './useWaitForScrollEnd';

type ScrollChatToBottom = (options?: { ignoreNoScroll?: boolean | undefined }) => void;

export const ScrollChatContext = createContext<null | ScrollChatToBottom>(null);

export const useCreateContextChatScroll = () => {
  const messageListRef = useRef<HTMLDivElement>(null);
  const messages = useAtomValue(messagesState);
  const waitForScrollEnd = useWaitForScrollEnd(messageListRef);

  const scrollChatToBottom = useCallback<ScrollChatToBottom>(
    ({ ignoreNoScroll = false } = {}) => {
      if (messageListRef.current) {
        if (ignoreNoScroll || !last(messages)?.noScroll) {
          messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
        }
      }
    },
    [messageListRef, messages],
  );

  useLayoutEffect(() => {
    if (messageListRef.current) {
      if (last(messages)?.noScroll) {
        // Check if the last message has noScroll flag
        // Wait if scroll is in progress
        waitForScrollEnd()
          .then(() => {
            // Perform any actions needed after scrolling has stopped
            if (messageListRef.current) messageListRef.current.scrollTop += 30;
          })
          .catch((err: unknown) => {
            console.error('waitForScrollEnd error:', err);
          });
      } else {
        // Scroll to the bottom of the chat if the last message does not have noScroll flag
        messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      }
    }
  }, [messages, waitForScrollEnd, scrollChatToBottom]);

  return {
    messageListRef,
    scrollChatContextValue: scrollChatToBottom,
  };
};

export const useScrollChatToBottom = () => {
  const scrollChatToBottom = useContext(ScrollChatContext);
  return scrollChatToBottom;
};
