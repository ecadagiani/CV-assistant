import type { RefObject } from 'react';

import { useEffect, useEffectEvent } from 'react';

import { useRegisterChatInputFocus } from 'src/chat/inputFocus';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';

import type { ContactFieldName } from './validateContact';

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Focuses the first field that is empty or wrong, or the message, the last one, when the form is ready to leave. */
function focusFirstFieldToFill(form: HTMLFormElement | null): void {
  const fields = [...(form?.querySelectorAll<Field>('input, textarea') ?? [])];
  const isToFill = (field: Field) => !field.value.trim() || field.matches("[aria-invalid='true']");
  (fields.find(isToFill) ?? fields.at(-1))?.focus();
}

/**
 * Puts the visitor on the first field to fill when the form opens, and on the address when the server refuses it. Not
 * on a touch screen, where the keyboard would cover the answer that comes with the form.
 * @returns the function that focuses a field, for the error that the visitor must see at once
 */
export function useContactFormFocus(formRef: RefObject<HTMLFormElement | null>, isAddressRefused: boolean) {
  const registerFocusCallback = useRegisterChatInputFocus();
  const hasFinePointer = useMediaQuery(MEDIA.fine);

  const focusField = (name: ContactFieldName) => {
    formRef.current?.querySelector<Field>(`[name='${name}']`)?.focus();
  };

  const focusOpenedForm = useEffectEvent(() => {
    if (hasFinePointer) focusFirstFieldToFill(formRef.current);
  });
  useEffect(
    function enterForm() {
      registerFocusCallback(() => {
        focusFirstFieldToFill(formRef.current);
      });
      focusOpenedForm();
    },
    [formRef, registerFocusCallback],
  );

  const focusRefusedAddress = useEffectEvent(() => {
    // a refusal that comes late finds the visitor in the field that they correct
    const isInField = !!formRef.current?.querySelector('input:focus, textarea:focus');
    if (hasFinePointer && !isInField) focusField('email');
  });
  useEffect(
    function showRefusedAddress() {
      if (isAddressRefused) focusRefusedAddress();
    },
    [isAddressRefused],
  );

  return focusField;
}
