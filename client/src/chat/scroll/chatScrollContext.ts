import { createContext, useContext } from 'react';

/** What the rest of the page can ask of the scroll of the conversation. */
export type ChatScroll = {
  /** Gives the focus a place when the button that has it leaves the page. It scrolls nothing. */
  focusCurrentExchange: () => void;
  /** Scrolls to the last exchange, wherever the visitor is. */
  showCurrentExchange: () => void;
};

export const ChatScrollContext = createContext<ChatScroll | null>(null);

export function useChatScroll(): ChatScroll {
  const chatScroll = useContext(ChatScrollContext);
  if (!chatScroll) throw new Error('useChatScroll must be used within ChatScrollContext');
  return chatScroll;
}
