import type { RefObject } from 'react';

import { useEffect, useEffectEvent } from 'react';

import { useRegisterChatInputFocus } from 'src/chat/inputFocus';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';

/** Whether the visitor is doing something else: the focus is somewhere, or some text is selected, to be copied. */
const isVisitorBusy = (): boolean =>
  (document.activeElement ?? document.body) !== document.body || document.getSelection()?.isCollapsed === false;

/**
 * Lets an idle visitor type at once: when the field appears, then before and after each answer. Never on a touch screen,
 * where the keyboard would cover the answer.
 * Returns the function that focuses the field after a press on Send.
 */
export function useQuestionFieldFocus(fieldRef: RefObject<HTMLElement | null>, isSendingBlocked: boolean): () => void {
  const registerFocusCallback = useRegisterChatInputFocus();
  const hasFinePointer = useMediaQuery(MEDIA.fine);

  const focusField = () => {
    if (hasFinePointer) fieldRef.current?.focus({ preventScroll: true });
  };

  useEffect(
    function registerField() {
      registerFocusCallback(() => {
        fieldRef.current?.focus({ preventScroll: true });
      });
    },
    [fieldRef, registerFocusCallback],
  );

  const focusIdleVisitor = useEffectEvent(() => {
    if (!isVisitorBusy()) focusField();
  });
  useEffect(
    function focusAroundEachAnswer() {
      focusIdleVisitor();
    },
    [isSendingBlocked],
  );

  return focusField;
}
