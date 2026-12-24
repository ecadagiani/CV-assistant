import type { RefObject } from 'react';

import { useEffect, useEffectEvent } from 'react';

import { useRegisterChatInputFocus } from 'src/chat/inputFocus';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Focuses the first field that is empty or wrong, or the last one, the message, when nothing is left to fill. */
function focusFirstFieldToFill(form: HTMLFormElement | null): void {
  const fields = [...(form?.querySelectorAll<Field>('input, textarea') ?? [])];
  const isToFill = (field: Field) => !field.value.trim() || field.matches("[aria-invalid='true']");
  (fields.find(isToFill) ?? fields.at(-1))?.focus();
}

/**
 * Puts the visitor on the first field to fill when the form opens, and on the address when the server refuses it. Never
 * by itself on a touch screen, where the keyboard would cover the answer that comes with the form.
 * Returns the function that focuses the first of some fields, by their names.
 */
export function useContactFormFocus(formRef: RefObject<HTMLFormElement | null>, isAddressRefused: boolean) {
  const registerFocusCallback = useRegisterChatInputFocus();
  const hasFinePointer = useMediaQuery(MEDIA.fine);

  const focusFirstField = (names: readonly string[]) => {
    const selector = names.map((name) => `[name='${name}']`).join(', ');
    formRef.current?.querySelector<Field>(selector)?.focus();
  };

  useEffect(
    function registerForm() {
      registerFocusCallback(() => {
        focusFirstFieldToFill(formRef.current);
      });
    },
    [formRef, registerFocusCallback],
  );

  const focusOpenedForm = useEffectEvent(() => {
    if (hasFinePointer) focusFirstFieldToFill(formRef.current);
  });
  useEffect(function enterForm() {
    focusOpenedForm();
  }, []);

  const focusRefusedAddress = useEffectEvent(() => {
    // when the refusal comes late, the visitor may already be correcting a field
    const isInField = !!formRef.current?.querySelector('input:focus, textarea:focus');
    if (hasFinePointer && !isInField) focusFirstField(['email']);
  });
  useEffect(
    function showRefusedAddress() {
      if (isAddressRefused) focusRefusedAddress();
    },
    [isAddressRefused],
  );

  return focusFirstField;
}
