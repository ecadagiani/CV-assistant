import type { ChatMessage } from 'src/store/messages';

export type Messages = readonly Pick<ChatMessage, 'id' | 'isOwn' | 'isPast'>[];

type MessagesChange = {
  behavior: ScrollBehavior;
  /** An answer came, or grew: a streamed one is a new object each time, with the same id. */
  hasNewAnswer: boolean;
  /** The visitor sent the last message, or changed the conversation: they want to see it wherever they are. */
  isAsked: boolean;
};

/** Tells how the conversation goes from the messages that it showed to the next ones. */
export function readMessagesChange(previous: Messages, messages: Messages): MessagesChange {
  const lastMessage = messages.at(-1);
  const isNewConversation = messages[0]?.id !== previous[0]?.id;
  const isNewMessage = lastMessage?.id !== previous.at(-1)?.id;
  return {
    // smoothly to a new message (the CSS of the list). At once to a conversation that comes back, and to the next lines
    // of a stream: Chromium ignores the wheel and the touches of the visitor during a smooth scroll
    behavior: isNewMessage && !lastMessage?.isPast ? 'auto' : 'instant',
    hasNewAnswer: lastMessage !== previous.at(-1) && lastMessage?.isOwn === false,
    isAsked: isNewConversation || (isNewMessage && lastMessage?.isOwn === true),
  };
}
