import { useAtomValue } from 'jotai';
import last from 'lodash/last';
import { createContext, useContext, useLayoutEffect, useRef } from 'react';

import { messagesState } from 'src/store/messages';
import waitForScrollEnd from 'src/utils/waitForScrollEnd';

type ScrollChatToBottom = (options?: { ignoreNoScroll?: boolean | undefined }) => void;

export const ScrollChatContext = createContext<null | ScrollChatToBottom>(null);

export const useCreateContextChatScroll = () => {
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
