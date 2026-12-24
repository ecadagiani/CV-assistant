import { useAtomValue, useStore } from 'jotai';
import { useEffect } from 'react';

import { SERVER_SILENCE_DELAY } from 'src/constants';
import { answerState } from 'src/store/answer';
import { connectionState } from 'src/store/connection';
import { lastMessageState } from 'src/store/messages';

import { endWait } from './conversation';

/**
 * Stops waiting for an answer after a silence of the server: a lost answer must not block the chat. Each news starts the
 * count again: a message, a piece of a text, a connection that comes back.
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
