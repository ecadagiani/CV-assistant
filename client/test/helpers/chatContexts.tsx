import type { ReactNode } from 'react';

import { ChatInputFocusContext, useInputFocusOwner } from '../../src/chat/inputFocus';
import { ChatScrollContext } from '../../src/chat/scroll/scroll';

/** A conversation that nothing scrolls: a test that looks at its scroll gives its own context. */
const STILL_CHAT = { focusCurrentExchange: () => undefined, showCurrentExchange: () => undefined };

/** Gives the contexts of the chat to what is rendered, as the page does. */
function WithChatContexts({ children }: { children: ReactNode }) {
  return (
    <ChatScrollContext value={STILL_CHAT}>
      <ChatInputFocusContext value={useInputFocusOwner()}>{children}</ChatInputFocusContext>
    </ChatScrollContext>
  );
}

export default WithChatContexts;
