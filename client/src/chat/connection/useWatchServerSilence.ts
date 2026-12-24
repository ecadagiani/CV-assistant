import { useAtomValue, useStore } from 'jotai';
import { useEffect } from 'react';

import { SERVER_SILENCE_DELAY } from 'src/constants';
import { answerState } from 'src/store/answer';
import { connectionState } from 'src/store/connection';
import { lastMessageState } from 'src/store/messages';

import { endWait } from './conversation';

/**
 * Watches the silence of the server while it owes an answer: after SERVER_SILENCE_DELAY ms without news, the chat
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
      }, SERVER_SILENCE_DELAY);
      return function stopWaiting() {
        clearTimeout(timer);
        wait.abort();
      };
    },
    [answer, isConnected, lastMessage, store],
  );
}
