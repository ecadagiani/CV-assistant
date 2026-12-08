import type { RefObject } from 'react';

import { useAtomValue, useSetAtom } from 'jotai';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import type { ChatInput } from 'contract/payloads';

import { DISABLED_INPUT_TIMEOUT } from 'src/constants';
import { isInputDisabledState } from 'src/store/chat';
import { showInputState } from 'src/store/input';

type ChatInputFocus = {
  focusChatInput: () => void;
  formShake: boolean;
  registerFocusCallback: (method: () => void) => void;
};

export const ChatInputFocusContext = createContext<ChatInputFocus | null>(null);

/**
 * Reads the focus of the chat input that the Chat controller gives.
 * @returns the focus methods and the shake state of the form
 */
const useChatInputFocusContext = (): ChatInputFocus => {
  const context = useContext(ChatInputFocusContext);
  if (!context) throw new Error('useChatInputFocusContext must be used within ChatInputFocusContext');
  return context;
};

export const useCreateContextChatInputFocus = (): ChatInputFocus => {
  const focusMethod = useRef<(() => void) | null>(null);
  const [formShake, setFormShake] = useState(false);

  const shakeTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  // stop the shake timer on unmount
  useEffect(
    () => () => {
      clearTimeout(shakeTimeout.current);
    },
    [],
  );

  // shake the form for 1 s; a new shake restarts the timer
  const triggerShake = () => {
    setFormShake(true);
    clearTimeout(shakeTimeout.current);
    shakeTimeout.current = setTimeout(() => {
      setFormShake(false);
    }, 1000);
  };

  // save the focus method, gived by the input, in useRegisterChatInputFocus
  const registerFocusCallback = (method: () => void) => {
    focusMethod.current = method;
  };

  // call the focus method
  const focusChatInput = () => {
    if (focusMethod.current) {
      triggerShake();
      focusMethod.current();
    }
  };

  return {
    focusChatInput,
    formShake,
    registerFocusCallback,
  };
};

export const useRegisterChatInputFocus = () => {
  const { formShake, registerFocusCallback } = useChatInputFocusContext();

  // shortcut function, to register the focus method and trigger the shake with the inputRef
  const registerInput = (inputRef: RefObject<HTMLElement | null>) => {
    registerFocusCallback(() => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    });
  };

  return {
    formShake,
    registerFocusCallback,
    registerInput,
  };
};

export const useChatInputFocus = () => {
  const { focusChatInput } = useChatInputFocusContext();
  return focusChatInput;
};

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
    // If the server is waiting for a response, we disable the form for 4 seconds
    const timer = setTimeout(() => {
      setTimedOut(true);
    }, DISABLED_INPUT_TIMEOUT);
    return () => {
      clearTimeout(timer);
    };
  }, [isInputDisabled]);

  return isInputDisabled && !timedOut;
};
