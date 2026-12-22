/** A chat with the real scroll of the conversation, around the list of scrolledList.ts. */
import { useState } from 'react';

import { ScrollChatContext, useCreateContextChatScroll, useScrollChatToBottom } from '../../src/chat/scroll.ts';
import { LIST_ID } from './scrolledList.ts';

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

/** The list with a picture, and what makes it scroll: the button above, and the replies that cover its bottom. */
export function Chat() {
  const [bottomHeight, setBottomHeight] = useState(50);
  const { messageListRef, scrollChatContextValue } = useCreateContextChatScroll(bottomHeight);
  return (
    <ScrollChatContext value={scrollChatContextValue}>
      <div data-testid={LIST_ID} ref={messageListRef}>
        <img alt="A capture" src="capture.png" />
      </div>
      <ScrollButton />
      <button
        onClick={() => {
          setBottomHeight(100);
        }}
        type="button"
      >
        Show the replies
      </button>
    </ScrollChatContext>
  );
}
