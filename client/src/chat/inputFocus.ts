import { useAtomValue } from 'jotai';
import { createContext, useContext, useState } from 'react';
import { flushSync } from 'react-dom';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { isReadOnlyState } from 'src/store/urlFlags';
import { MEDIA } from 'src/styles/breakpoints';

import { useChatScroll } from './scroll/chatScrollContext';

type ChatInputFocus = {
  /** Focuses the form on the page, whichever it is. */
  focusChatInput: () => void;
  /** For the form on the page: tells how to focus it. */
  registerFocusCallback: (focusForm: () => void) => void;
};

export const ChatInputFocusContext = createContext<ChatInputFocus | null>(null);

function createInputFocus(): ChatInputFocus {
  let focusCurrentForm: (() => void) | undefined;
  return {
    focusChatInput: () => {
      focusCurrentForm?.();
    },
    registerFocusCallback: (focusForm) => {
      focusCurrentForm = focusForm;
    },
  };
}

/** For the page, which gives it to ChatInputFocusContext. */
export function useInputFocusOwner(): ChatInputFocus {
  const [inputFocus] = useState(createInputFocus);
  return inputFocus;
}

function useInputFocusContext(): ChatInputFocus {
  const inputFocus = useContext(ChatInputFocusContext);
  if (!inputFocus) throw new Error('The focus of the chat input must be used within ChatInputFocusContext');
  return inputFocus;
}

export const useChatInputFocus = () => useInputFocusContext().focusChatInput;

export const useRegisterChatInputFocus = () => useInputFocusContext().registerFocusCallback;

/**
 * For a control that leaves the page once it is pressed, such as a suggested reply: runs its action, then gives the
 * focus its next place. This is the input, where the visitor can type at once. It is the last exchange on a touch
 * screen, where the input would open the keyboard over the answer, and in a read-only conversation.
 */
export function useFocusAfterPress(): (press: () => void) => void {
  const focusChatInput = useChatInputFocus();
  const { focusCurrentExchange } = useChatScroll();
  const hasFinePointer = useMediaQuery(MEDIA.fine);
  const isReadOnly = useAtomValue(isReadOnlyState);

  return (press) => {
    // the last exchange can be the one that the press adds
    flushSync(press);
    if (hasFinePointer && !isReadOnly) focusChatInput();
    else focusCurrentExchange();
  };
}
