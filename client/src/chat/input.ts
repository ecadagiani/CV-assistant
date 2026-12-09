import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useState } from 'react';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { DISABLED_INPUT_TIMEOUT } from 'src/constants';
import { isInputDisabledState } from 'src/store/chat';
import { showInputState } from 'src/store/input';

export const useSetInputType = () => {
  const setInput = useSetAtom(showInputState);
  return (inputType: ChatInput['type'], data: ChatInput['data'] = {}) => {
    // The caller pairs the type of the form with the data of that form
    setInput({ data, type: inputType } as ChatInput);
  };
};

/**
 * Tells whether the form waits for the reply of the server: it stops waiting after DISABLED_INPUT_TIMEOUT ms.
 * @returns true while the input is disabled and the timeout has not passed
 */
export const useResponseWaitingWithTimeout = () => {
  const isInputDisabled = useAtomValue(isInputDisabledState);
  const [timedOut, setTimedOut] = useState(false);

  // a new wait, or its end: the timeout of the previous wait no longer counts
  const [previousIsInputDisabled, setPreviousIsInputDisabled] = useState(isInputDisabled);
  if (previousIsInputDisabled !== isInputDisabled) {
    setPreviousIsInputDisabled(isInputDisabled);
    setTimedOut(false);
  }

  useEffect(() => {
    if (!isInputDisabled) return undefined;
    // the form stops waiting for the reply after DISABLED_INPUT_TIMEOUT ms
    const timer = setTimeout(() => {
      setTimedOut(true);
    }, DISABLED_INPUT_TIMEOUT);
    return () => {
      clearTimeout(timer);
    };
  }, [isInputDisabled]);

  return isInputDisabled && !timedOut;
};
