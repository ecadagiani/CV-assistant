import { useAtomValue } from 'jotai';
import { createContext, useContext, useRef } from 'react';
import { flushSync } from 'react-dom';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { incognitoState } from 'src/store/chat';
import { MEDIA } from 'src/styles/breakpoints';

import { useChatScroll } from './scroll/scroll';

type ChatInputFocus = {
  focusChatInput: () => void;
  registerFocusCallback: (method: () => void) => void;
};

export const ChatInputFocusContext = createContext<ChatInputFocus | null>(null);

/** Reads the focus of the chat input that the Chat controller gives. */
const useChatInputFocusContext = (): ChatInputFocus => {
  const context = useContext(ChatInputFocusContext);
  if (!context) throw new Error('useChatInputFocusContext must be used within ChatInputFocusContext');
  return context;
};

export const useCreateContextChatInputFocus = (): ChatInputFocus => {
  const focusMethod = useRef<(() => void) | null>(null);

  return {
    focusChatInput: () => {
      focusMethod.current?.();
    },
    registerFocusCallback: (method) => {
      focusMethod.current = method;
    },
  };
};

/** For the form on the page: gives the context the way to focus it. */
export const useRegisterChatInputFocus = () => useChatInputFocusContext().registerFocusCallback;

export const useChatInputFocus = () => useChatInputFocusContext().focusChatInput;

/**
 * Does what the visitor asks with a control that leaves the page once it is pressed, such as a reply, then gives the
 * focus its next place: the input, where they can type at once. It goes to the last exchange on a touch screen, where the
 * input would open the keyboard over the answer, and in a conversation that is only read, which has no input.
 */
export const useFocusAfterPress = () => {
  const { focusChatInput } = useChatInputFocusContext();
  const { focusCurrentExchange } = useChatScroll();
  const hasFinePointer = useMediaQuery(MEDIA.fine);
  const isReadOnly = useAtomValue(incognitoState);

  return (press: () => void) => {
    // the last exchange can be the one that the press adds
    flushSync(press);
    if (hasFinePointer && !isReadOnly) focusChatInput();
    else focusCurrentExchange();
  };
};
