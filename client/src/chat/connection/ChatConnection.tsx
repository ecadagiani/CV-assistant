import type { ReactNode } from 'react';

import { useStore } from 'jotai';
import { useEffect } from 'react';

import { leaveConversation, openConversation } from './conversation';
import { useWatchServerSilence } from './useWatchServerSilence';

/**
 * Opens the conversation with the page. useWatchServerSilence re-renders this component on every message, but not its
 * children.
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
