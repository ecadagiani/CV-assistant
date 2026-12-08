import type { RefObject } from 'react';

import { createContext, useContext, useEffect, useRef, useState } from 'react';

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
