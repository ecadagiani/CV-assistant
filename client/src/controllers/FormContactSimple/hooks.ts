import type { RefObject } from 'react';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useRegisterChatInputFocus } from 'src/chat/inputFocus';
import { emailRegex } from 'src/constants/regex';

export function useFormContactSimpleErrors(email: string, name: string, body: string) {
  const { t } = useTranslation();
  const [errors, setErrors] = useState({ body: '', email: '', name: '' });

  const findErrors = (_email: string, _name: string, _body: string) => {
    const newErrors = { body: '', email: '', name: '' };
    if (!_email.trim()) {
      newErrors.email = t('Email is required');
    } else if (!emailRegex.test(_email.trim())) {
      newErrors.email = t('Email is not valid');
    }
    if (!_name.trim()) {
      newErrors.name = t('Name is required');
    }
    if (!_body.trim()) {
      newErrors.body = t('Message is required');
    }
    return newErrors;
  };

  const hasError = Object.values(findErrors(email, name, body)).some((error) => error);

  return {
    errors,
    findErrors,
    hasError,
    setErrors,
  };
}
export function useFormContactSimpleFocus() {
  const emailInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);
  const { formShake, registerFocusCallback } = useRegisterChatInputFocus();

  /** Focuses the first empty input of the form. */
  const focusFirstEmptyInput = () => {
    const emailValue = emailInputRef.current?.value ?? '';
    const nameValue = nameInputRef.current?.value ?? '';
    const bodyValue = bodyInputRef.current?.value ?? '';

    if (!emailValue.trim() && emailInputRef.current) {
      emailInputRef.current.focus();
    } else if (!nameValue.trim() && nameInputRef.current) {
      nameInputRef.current.focus();
    } else if (!bodyValue.trim() && bodyInputRef.current) {
      bodyInputRef.current.focus();
    }
  };

  // Register the focus callback. Runs once on mount:
  // React Compiler keeps registerFocusCallback stable

  useEffect(() => {
    registerFocusCallback(focusFirstEmptyInput);
    focusFirstEmptyInput();
  }, [registerFocusCallback]);
  return {
    bodyInputRef,
    emailInputRef,
    focusFirstEmptyInput,
    formShake,
    nameInputRef,
  };
}

export function useTextAreaHeight(bodyInputRef: RefObject<HTMLTextAreaElement | null>, body: string) {
  // Manage the height of the textarea
  useEffect(() => {
    if (bodyInputRef.current) {
      // We need to reset the height momentarily to get the correct scrollHeight for the textarea
      // We then set the height directly, outside of the render loop
      // Trying to set this with state or a ref will product an incorrect value.

      bodyInputRef.current.style.height = '0px';
      bodyInputRef.current.style.height = `${bodyInputRef.current.scrollHeight}px`;
    }
  }, [bodyInputRef, body]);
}
