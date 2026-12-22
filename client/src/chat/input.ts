import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useState } from 'react';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { DISABLED_INPUT_TIMEOUT } from 'src/constants';
import { isAnswerPendingState } from 'src/store/chat';
import { showInputState } from 'src/store/input';
import { lastMessageState } from 'src/store/messages';

export const useSetInputType = () => {
  const setInput = useSetAtom(showInputState);
  return (inputType: ChatInput['type'], data: ChatInput['data'] = {}) => {
    // The caller pairs the type of the form with the data of that form
    setInput({ data, type: inputType } as ChatInput);
  };
};

/**
 * Tells whether the form waits for the answer of the server. It stops waiting after DISABLED_INPUT_TIMEOUT ms of
 * silence: each new message, and each new text of a streamed one, starts the timeout again.
 * @returns true while the answer is pending and the timeout has not passed
 */
export const useResponseWaitingWithTimeout = () => {
  const isAnswerPending = useAtomValue(isAnswerPendingState);
  const lastMessage = useAtomValue(lastMessageState);
  const [timedOut, setTimedOut] = useState(false);

  // a new wait, its end, or news of the answer: the timeout of the previous silence no longer counts
  const [previous, setPrevious] = useState({ isAnswerPending, lastMessage });
  if (previous.isAnswerPending !== isAnswerPending || previous.lastMessage !== lastMessage) {
    setPrevious({ isAnswerPending, lastMessage });
    setTimedOut(false);
  }

  useEffect(
    function stopWaitingAfterSilence() {
      if (!isAnswerPending) return undefined;
      const timer = setTimeout(() => {
        setTimedOut(true);
      }, DISABLED_INPUT_TIMEOUT);
      return () => {
        clearTimeout(timer);
      };
    },
    [isAnswerPending, lastMessage],
  );

  return isAnswerPending && !timedOut;
};
