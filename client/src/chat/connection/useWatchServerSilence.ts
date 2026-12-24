import { useAtomValue, useStore } from 'jotai';
import { useEffect } from 'react';

import { endWait } from 'src/chat/connection/conversation';
import { DISABLED_INPUT_TIMEOUT } from 'src/constants';
import { answerState } from 'src/store/chat';
import { connectionState } from 'src/store/connection';
import { lastMessageState } from 'src/store/messages';

/**
 * Watches the silence of the server while it owes an answer: after DISABLED_INPUT_TIMEOUT ms without news, the chat
 * stops waiting, so that a lost answer does not block it. Each new message, and each new text of a streamed one, starts
 * the count again, and so does a connection that comes back: nothing can come without it. Called once, by
 * ChatConnection.
 */
export function useWatchServerSilence(): void {
  const store = useStore();
  const answer = useAtomValue(answerState);
  const isConnected = useAtomValue(connectionState) === 'open';
  const lastMessage = useAtomValue(lastMessageState);

  useEffect(
    function watchServerSilence() {
      if (answer !== 'pending' || !isConnected) return undefined;
      const wait = new AbortController();
      const timer = setTimeout(() => {
        void endWait(store, wait.signal);
      }, DISABLED_INPUT_TIMEOUT);
      return function stopWaiting() {
        clearTimeout(timer);
        wait.abort();
      };
    },
    [answer, isConnected, lastMessage, store],
  );
}
