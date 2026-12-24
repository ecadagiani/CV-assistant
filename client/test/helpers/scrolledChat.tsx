/** A chat with the real scroll of the conversation, around the list of scrolledList.ts. */
import { ScrollChatContext, useChatScroll, useCreateContextChatScroll } from '../../src/chat/scroll/scroll';
import { EXCHANGE_ID, LIST_ID } from './scrolledList';

export function ScrollButtons() {
  const { focusCurrentExchange, showCurrentExchange } = useChatScroll();
  return (
    <>
      <button onClick={showCurrentExchange} type="button">
        Scroll
      </button>
      <button onClick={focusCurrentExchange} type="button">
        Focus
      </button>
    </>
  );
}

/** The list with a picture, and the buttons above. */
export function Chat() {
  const { chatScroll, currentExchangeRef, messageListRef } = useCreateContextChatScroll();
  return (
    <ScrollChatContext value={chatScroll}>
      <div data-testid={LIST_ID} ref={messageListRef}>
        <img alt="A capture" src="capture.png" />
        <div>
          <section data-testid={EXCHANGE_ID} ref={currentExchangeRef} tabIndex={-1} />
        </div>
      </div>
      <ScrollButtons />
    </ScrollChatContext>
  );
}
