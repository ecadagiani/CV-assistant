import type { ReactNode } from 'react';

import { ChatInputFocusContext, useCreateContextChatInputFocus } from '../../src/chat/inputFocus';
import { ScrollChatContext } from '../../src/chat/scroll/scroll';

/** A conversation that nothing scrolls: a test that looks at its scroll gives its own context. */
const STILL_CHAT = { focusCurrentExchange: () => undefined, showCurrentExchange: () => undefined };

/** Gives the contexts of the chat to what is rendered, as the Chat controller does. */
function WithChatContexts({ children }: { children: ReactNode }) {
  return (
    <ScrollChatContext value={STILL_CHAT}>
      <ChatInputFocusContext value={useCreateContextChatInputFocus()}>{children}</ChatInputFocusContext>
    </ScrollChatContext>
  );
}

export default WithChatContexts;
