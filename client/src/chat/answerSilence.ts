import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect } from 'react';

import { DISABLED_INPUT_TIMEOUT } from 'src/constants';
import { isAnswerPendingState, isServerSilentState } from 'src/store/chat';
import { lastMessageState } from 'src/store/messages';

/**
 * Watches the silence of the server while it owes an answer: after DISABLED_INPUT_TIMEOUT ms without news, the chat
 * stops waiting, so that a lost answer does not block it. Each new message, and each new text of a streamed one, ends
 * the silence. Called once, by SocketProvider.
 */
export function useWatchServerSilence(): void {
  const isAnswerPending = useAtomValue(isAnswerPendingState);
  const lastMessage = useAtomValue(lastMessageState);
  const setServerSilent = useSetAtom(isServerSilentState);

  useEffect(
    function watchServerSilence() {
      if (!isAnswerPending) return undefined;
      const timer = setTimeout(() => {
        setServerSilent(true);
      }, DISABLED_INPUT_TIMEOUT);
      return function endSilence() {
        clearTimeout(timer);
        setServerSilent(false);
      };
    },
    [isAnswerPending, lastMessage, setServerSilent],
  );
}
