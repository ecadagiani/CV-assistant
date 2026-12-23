/** A chat with the real scroll of the conversation, around the list of scrolledList.ts. */
import { useState } from 'react';

import { ScrollChatContext, useCreateContextChatScroll, useScrollChatToBottom } from '../../src/chat/scroll.ts';
import { EXCHANGE_ID, LIST_ID } from './scrolledList.ts';

export function ScrollButton() {
  const scrollChatToBottom = useScrollChatToBottom();
  return (
    <button
      onClick={() => {
        scrollChatToBottom();
      }}
      type="button"
    >
      Scroll
    </button>
  );
}

/** The list with a picture, and what makes it scroll: the button above, and the replies that make it shorter. */
export function Chat() {
  const [listHeight, setListHeight] = useState(600);
  const { currentExchangeRef, messageListRef, scrollChatContextValue } = useCreateContextChatScroll(listHeight);
  return (
    <ScrollChatContext value={scrollChatContextValue}>
      <div data-testid={LIST_ID} ref={messageListRef}>
        <img alt="A capture" src="capture.png" />
        <section data-testid={EXCHANGE_ID} ref={currentExchangeRef} />
      </div>
      <ScrollButton />
      <button
        onClick={() => {
          setListHeight(550);
        }}
        type="button"
      >
        Show the replies
      </button>
    </ScrollChatContext>
  );
}
