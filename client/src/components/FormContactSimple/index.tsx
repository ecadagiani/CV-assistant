import type { ChangeEvent, SyntheticEvent } from 'react';

import { useAtom, useAtomValue } from 'jotai';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import CancelIcon from 'src/assets/icons/cancel.svg?react';
import SendIcon from 'src/assets/icons/send.svg?react';
import { CONTACT_BODY_MAX_LENGTH, CONTACT_INPUT_MAX_LENGTH, INPUT_TYPE } from 'src/constants';
import { useSetInputType } from 'src/hooks/inputHooks';
import { useSocket } from 'src/hooks/useSocket';
import { isInputDisabledState } from 'src/store/chat';
import { contactInputValueState, inputTypeState } from 'src/store/input';

import Alert from '../Alert';
import ContactField from './ContactField';
import { useFormContactSimpleErrors, useFormContactSimpleFocus, useTextAreaHeight } from './hooks';
import { ButtonContainer, CancelButton, Form, InputEmail, InputName, SubmitButton, TextAreaBody } from './styles';

function FormContactSimple() {
  const { t } = useTranslation();
  const { data: serverInputData } = useAtomValue(inputTypeState);
  const [inputValue, setInputValue] = useAtom(contactInputValueState); // { body: '', email: '', name: ''}
  const setInputType = useSetInputType();
  const { sendCancelContactMessage, sendContactMessage } = useSocket();
  const isInputDisabled = useAtomValue(isInputDisabledState);
  const { isConnected } = useSocket();

  // Alert show state
  const [showCancelAlert, setShowCancelAlert] = useState(false);
  const [showSendAlert, setShowSendAlert] = useState(false);

  // Input values
  const { body, email, name } = inputValue;

  // Errors management
  const { errors, findErrors, hasError, setErrors } = useFormContactSimpleErrors(email, name, body);

  // Focus management
  const { bodyInputRef, emailInputRef, focusFirstEmptyInput, formShake, nameInputRef } = useFormContactSimpleFocus(
    email,
    name,
    body,
  );

  // Manage the height of the textarea
  useTextAreaHeight(bodyInputRef, body);

  // onUnmount reset the input value
  useEffect(
    () => () => {
      setInputValue({ body: '', email: '', name: '' });
    },
    [setInputValue],
  );

  // If the server sends data, we update the input value
  useEffect(() => {
    if (serverInputData.name || serverInputData.body || serverInputData.email) {
      setInputValue((prev) => {
        const next = {
          body: serverInputData.body ?? prev.body,
          email: serverInputData.email ?? prev.email,
          name: serverInputData.name ?? prev.name,
        };
        focusFirstEmptyInput(next);
        return next;
      });
    }
  }, [setInputValue, focusFirstEmptyInput, serverInputData]);

  const onInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setInputValue((prev) => ({ ...prev, [e.target.name]: e.target.value }));
      setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
    },
    [setErrors, setInputValue],
  );

  const onSubmit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (hasError) {
      setErrors(findErrors(email, name, body));
      return;
    }
    if (isInputDisabled) return;
    if (!isConnected) return;
    setShowSendAlert(true);
  };

  const onCancel = () => {
    if (isInputDisabled) return;
    if (!isConnected) return;
    setShowCancelAlert(true);
  };

  const cancelFormContact = () => {
    if (isInputDisabled) return;
    if (!isConnected) return;
    setShowCancelAlert(false);
    setInputType(INPUT_TYPE.DEFAULT);
    sendCancelContactMessage();
  };

  const sendContactForm = () => {
    if (isInputDisabled) return;
    if (!isConnected) return;
    setShowSendAlert(false);
    sendContactMessage({ body, email, name });
  };

  return (
    <Form $shake={formShake} onSubmit={onSubmit}>
      <ContactField errorMessage={errors.email} label={t('Email')}>
        <InputEmail
          autoComplete="email"
          id="email" // required for autocomplete to work
          maxLength={CONTACT_INPUT_MAX_LENGTH}
          name="email" // required for onChange to work
          onChange={onInputChange}
          placeholder={t('Contact Email')}
          ref={emailInputRef}
          type="email"
          value={email}
        />
      </ContactField>
      <ContactField errorMessage={errors.name} label={t('Name')}>
        <InputName
          autoComplete="name"
          id="name" // required for autocomplete to work
          maxLength={CONTACT_INPUT_MAX_LENGTH}
          name="name" // required for onChange to work
          onChange={onInputChange}
          placeholder={t('Contact Name')}
          ref={nameInputRef}
          type="text"
          value={name}
        />
      </ContactField>
      <ContactField errorMessage={errors.body} label={t('Message')}>
        <TextAreaBody
          aria-label={t('Write a the body of your message send to Eden')}
          id="body"
          maxLength={CONTACT_BODY_MAX_LENGTH}
          name="body" // required for onChange to work
          onChange={onInputChange}
          placeholder={t('Write your message here...')}
          ref={bodyInputRef}
          rows={3}
          value={body}
        />
      </ContactField>
      <ButtonContainer>
        <CancelButton disabled={isInputDisabled || !isConnected} onClick={onCancel} type="button">
          <CancelIcon />
          {t('Cancel')}
        </CancelButton>
        <SubmitButton $formIsInvalid={hasError} disabled={isInputDisabled || !isConnected} type="submit">
          <SendIcon />
          {t('Send')}
        </SubmitButton>
      </ButtonContainer>
      <Alert
        cancelButtonText={t('No')}
        confirmButtonText={t('Yes')}
        isOpen={showCancelAlert}
        onCancel={() => {
          setShowCancelAlert(false);
        }}
        onConfirm={cancelFormContact}
        showCancelButton
        text={t('Are you sure you want to cancel the message?')}
        title={t('Cancel the message?')}
      />
      <Alert
        cancelButtonText={t('No')}
        confirmButtonText={t('Yes')}
        isOpen={showSendAlert}
        onCancel={() => {
          setShowSendAlert(false);
        }}
        onConfirm={sendContactForm}
        showCancelButton
        text={t('Are you sure you want to send the message?')}
        title={t('Send the message?')}
      />
    </Form>
  );
}

const MemoizedFormContactSimple = React.memo(FormContactSimple);
export default MemoizedFormContactSimple;
