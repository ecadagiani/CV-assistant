import type { RefObject } from 'react';

import { useEffect, useEffectEvent } from 'react';

import { useRegisterChatInputFocus } from 'src/chat/inputFocus';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';

/** Whether the visitor does something else than write: the focus is somewhere, or a text is selected, to be copied. */
const isVisitorBusy = (): boolean =>
  (document.activeElement ?? document.body) !== document.body || document.getSelection()?.isCollapsed === false;

/**
 * Lets the visitor type without a press on the field: when the page opens, when the contact form closes, when an answer
 * starts and when it ends. Never on a touch screen, where the keyboard would cover the answer.
 * @returns the function that gives the focus back to the field after a press on the button that sends
 */
export function useQuestionFieldFocus(fieldRef: RefObject<HTMLElement | null>, isChatWaiting: boolean): () => void {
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
    [isChatWaiting],
  );

  return focusField;
}
