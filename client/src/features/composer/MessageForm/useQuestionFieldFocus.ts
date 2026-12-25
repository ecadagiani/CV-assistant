import type { RefObject } from 'react';

import { useEffect, useEffectEvent } from 'react';

import { useRegisterChatInputFocus } from 'src/chat/inputFocus';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';

/** Whether the visitor is doing something else: an element has the focus, or some text is selected, maybe to copy. */
const isVisitorBusy = (): boolean =>
  (document.activeElement ?? document.body) !== document.body || document.getSelection()?.isCollapsed === false;

/**
 * Lets an idle visitor type at once: when the field appears, then before and after each answer. Not on a touch screen,
 * where the keyboard would cover the answer.
 * Returns the function that focuses the field once Send is pressed.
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
