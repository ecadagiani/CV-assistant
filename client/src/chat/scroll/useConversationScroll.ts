import { useCreateContextChatScroll } from './scroll';
import { useConversationEnd } from './useConversationEnd';

/** The scroll of the conversation, and where the visitor is in it: for the page that holds the conversation. */
export function useConversationScroll() {
  const { chatScroll, currentExchangeRef, messageListRef, modeRef } = useCreateContextChatScroll();
  // second: both hooks listen to the same scroll, and this one reads the mode that the first one finds in it
  const { forgetDeparture, ...place } = useConversationEnd({ currentExchangeRef, listRef: messageListRef, modeRef });

  return {
    ...place,
    chatScroll,
    currentExchangeRef,
    goToLastAnswer: () => {
      forgetDeparture();
      chatScroll.showCurrentExchange();
    },
    messageListRef,
  };
}
