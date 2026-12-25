import type { ReactNode } from 'react';

import type { ChatScroll } from 'src/chat/scroll/chatScrollContext';

import ChatConnection from 'src/chat/connection/ChatConnection';
import { ChatInputFocusContext, useInputFocusOwner } from 'src/chat/inputFocus';
import { ChatScrollContext } from 'src/chat/scroll/chatScrollContext';

type ChatProvidersProps = {
  children: ReactNode;
  scroll: ChatScroll;
};

function ChatProviders({ children, scroll }: ChatProvidersProps) {
  const inputFocus = useInputFocusOwner();

  return (
    <ChatConnection>
      <ChatScrollContext value={scroll}>
        <ChatInputFocusContext value={inputFocus}>{children}</ChatInputFocusContext>
      </ChatScrollContext>
    </ChatConnection>
  );
}

export default ChatProviders;
