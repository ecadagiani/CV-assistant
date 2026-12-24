import type { ReactNode } from 'react';

import { useStore } from 'jotai';
import { useEffect } from 'react';

import { useWatchServerSilence } from 'src/chat/connection/useWatchServerSilence';

import { leaveConversation, openConversation } from './conversation';

/**
 * Ties the conversation of the visitor to the page it wraps: opens it when the page shows, leaves it when the page goes,
 * and watches the silence of the server meanwhile.
 */
function ChatConnection({ children }: { children: ReactNode }) {
  const store = useStore();
  useWatchServerSilence();

  useEffect(
    function connectToConversation() {
      void openConversation(store);
      return leaveConversation;
    },
    [store],
  );

  return children;
}

export default ChatConnection;
