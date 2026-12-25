import type { ChatMessage } from 'src/store/messages';

export type Messages = readonly Pick<ChatMessage, 'id' | 'isOwn' | 'isPast'>[];

type MessagesChange = {
  behavior: ScrollBehavior;
  /** An answer came, or grew: a streamed one is a new object each time, with the same id. */
  hasNewAnswer: boolean;
  /** The visitor sent the last message, or opened another conversation: they want to see it, wherever they are. */
  isAsked: boolean;
};

/** Compares the messages that the page showed with the next ones. */
export function readMessagesChange(previous: Messages, messages: Messages): MessagesChange {
  const lastMessage = messages.at(-1);
  const isNewConversation = messages[0]?.id !== previous[0]?.id;
  const isNewMessage = lastMessage?.id !== previous.at(-1)?.id;
  return {
    // 'auto' follows the CSS of the list: a smooth scroll to a new message. At once to a conversation that comes back,
    // and to the next lines of a stream: during a smooth scroll, Chromium ignores the visitor's wheel and touches
    behavior: isNewMessage && !lastMessage?.isPast ? 'auto' : 'instant',
    hasNewAnswer: lastMessage !== previous.at(-1) && lastMessage?.isOwn === false,
    isAsked: isNewConversation || (isNewMessage && lastMessage?.isOwn === true),
  };
}
