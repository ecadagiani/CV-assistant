import type { RefObject } from 'react';

import { useAtomValue, useSetAtom } from 'jotai';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import type { ChatInput } from 'contract/payloads';

import { DISABLED_INPUT_TIMEOUT } from 'src/constants';
import { isInputDisabledState } from 'src/store/chat';
import { inputTypeState } from 'src/store/input';

interface ChatInputFocus {
  focusChatInput: () => void;
  formShake: boolean;
  registerFocusCallback: (method: () => void) => void;
}

export const ChatInputFocusContext = createContext<ChatInputFocus>({
  focusChatInput: () => undefined,
  formShake: false,
  registerFocusCallback: () => undefined,
});

export const useCreateContextChatInputFocus = (): ChatInputFocus => {
  const focusMethod = useRef<(() => void) | null>(null);
  const [formShake, setFormShake] = useState(false);

  const triggerShake = useCallback(() => {
    setFormShake(true);
  }, []);

  // reset the formShake after 500ms
  useEffect(() => {
    if (formShake) {
      const timeout = setTimeout(() => {
        setFormShake(false);
      }, 1000);
      return () => {
        clearTimeout(timeout);
      };
    }
    return undefined;
  }, [formShake]);

  // save the focus method, gived by the input, in useRegisterChatInputFocus
  const registerFocusCallback = useCallback((method: () => void) => {
    focusMethod.current = method;
  }, []);

  // call the focus method
  const focusChatInput = useCallback(() => {
    if (focusMethod.current) {
      triggerShake();
      focusMethod.current();
    }
  }, [triggerShake]);

  const value = useMemo(
    () => ({
      focusChatInput,
      formShake,
      registerFocusCallback,
    }),
    [formShake, registerFocusCallback, focusChatInput],
  );
  return value;
};

export const useRegisterChatInputFocus = () => {
  const { formShake, registerFocusCallback } = useContext(ChatInputFocusContext);

  // shortcut function, to register the focus method and trigger the shake with the inputRef
  const registerInput = useCallback(
    (inputRef: RefObject<HTMLElement | null>) => {
      registerFocusCallback(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      });
    },
    [registerFocusCallback],
  );

  return {
    formShake,
    registerFocusCallback,
    registerInput,
  };
};

export const useChatInputFocus = () => {
  const { focusChatInput } = useContext(ChatInputFocusContext);
  return focusChatInput;
};

export const useSetInputType = () => {
  const setInput = useSetAtom(inputTypeState);
  return useCallback(
    (inputType: ChatInput['type'], data: ChatInput['data'] = {}) => {
      // The caller pairs the type of the form with the data of that form
      setInput({ data, type: inputType } as ChatInput);
    },
    [setInput],
  );
};

export const useResponseWaitingWithTimeout = () => {
  const isInputDisabled = useAtomValue(isInputDisabledState);
  const [disabled, setDisabled] = useState(false);
  useEffect(() => {
    if (isInputDisabled) {
      setDisabled(true);
      // If the server is waiting for a response, we disable the form for 4 seconds
      const timer = setTimeout(() => {
        setDisabled(false);
      }, DISABLED_INPUT_TIMEOUT);
      return () => {
        clearTimeout(timer);
      };
    }
    setDisabled(false);
    return undefined;
  }, [isInputDisabled]);

  return disabled;
};
