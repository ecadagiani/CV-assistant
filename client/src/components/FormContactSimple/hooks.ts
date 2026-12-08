import type { RefObject } from 'react';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { emailRegex } from 'src/constants/regex';
import { useRegisterChatInputFocus } from 'src/hooks/inputHooks';
import { useMemoizedCallback } from 'src/hooks/useCallback';

export function useFormContactSimpleErrors(email: string, name: string, body: string) {
  const { t } = useTranslation();
  const [errors, setErrors] = useState({ body: '', email: '', name: '' });

  const findErrors = useCallback(
    (_email: string, _name: string, _body: string) => {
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
    },
    [t],
  );

  const hasError = useMemo(() => {
    const errorFinded = findErrors(email, name, body);
    return Object.values(errorFinded).some((error) => error);
  }, [email, name, body, findErrors]);

  return {
    errors,
    findErrors,
    hasError,
    setErrors,
  };
}
export function useFormContactSimpleFocus(email: string, name: string, body: string) {
  const emailInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);
  const { formShake, registerFocusCallback } = useRegisterChatInputFocus();

  const focusFirstEmptyInput = useMemoizedCallback(
    (values: { body?: string | undefined; email?: string | undefined; name?: string | undefined } = {}) => {
      const emailValue = values.email ?? email;
      const nameValue = values.name ?? name;
      const bodyValue = values.body ?? body;

      if (!emailValue.trim() && emailInputRef.current) {
        emailInputRef.current.focus();
      } else if (!nameValue.trim() && nameInputRef.current) {
        nameInputRef.current.focus();
      } else if (!bodyValue.trim() && bodyInputRef.current) {
        bodyInputRef.current.focus();
      }
    },
    [email, name, body],
  );

  // Register the focus callback
  useEffect(() => {
    registerFocusCallback(focusFirstEmptyInput);
    focusFirstEmptyInput();
  }, [registerFocusCallback, focusFirstEmptyInput]);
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
