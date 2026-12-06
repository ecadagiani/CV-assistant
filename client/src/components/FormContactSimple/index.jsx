import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRecoilState, useRecoilValue } from 'recoil';

import CancelIcon from 'src/assets/icons/cancel.svg?react';
import SendIcon from 'src/assets/icons/send.svg?react';
import { CONTACT_BODY_MAX_LENGTH, CONTACT_INPUT_MAX_LENGTH, INPUT_TYPE } from 'src/constants';
import { useSetInputType } from 'src/hooks/inputHooks';
import { useSocket } from 'src/hooks/useSocket';
import { incognitoState, isInputDisabledState } from 'src/store/chat';
import { inputTypeState, inputValueStateFamily } from 'src/store/input';

import Alert from '../Alert';
import { useFormContactSimpleErrors, useFormContactSimpleFocus, useTextAreaHeight } from './hooks';
import InputContactForm from './InputContactForm';
import { ButtonContainer, CancelButton, Form, InputEmail, InputName, SubmitButton, TextAreaBody } from './styles';

function FormContactSimple() {
  const { t } = useTranslation();
  const { data: serverInputData } = useRecoilValue(inputTypeState);
  const [inputValue, setInputValue] = useRecoilState(inputValueStateFamily(INPUT_TYPE.CONTACT_SIMPLE)); // { body: '', email: '', name: ''}
  const setInputType = useSetInputType();
  const { sendCancelContactMessage, sendContactMessage } = useSocket();
  const isInputDisabled = useRecoilValue(isInputDisabledState);
  const disabledForIncognito = useRecoilValue(incognitoState);
  const { isConnected } = useSocket();

  // Alert show state
  const [showCancelAlert, setShowCancelAlert] = useState(false);
  const [showSendAlert, setShowSendAlert] = useState(false);

  // Input values
  const { body, email, name } = useMemo(
    () => ({
      body: inputValue?.body || '',
      email: inputValue?.email || '',
      name: inputValue?.name || '',
    }),
    [inputValue],
  );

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
    if (serverInputData?.name || serverInputData?.body || serverInputData?.email) {
      setInputValue((prev) => {
        const next = {
          ...prev,
          ...serverInputData,
        };
        focusFirstEmptyInput(next);
        return next;
      });
    }
  }, [setInputValue, focusFirstEmptyInput, serverInputData]);

  const onInputChange = useCallback(
    (e) => {
      setInputValue((prev) => ({ ...prev, [e.target.name]: e.target.value }));
      setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
    },
    [setErrors, setInputValue],
  );

  const onSubmit = (e) => {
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
    <Form $shake={formShake} disabled={isInputDisabled || !isConnected || disabledForIncognito} onSubmit={onSubmit}>
      <InputContactForm
        autoComplete="email"
        errorMessage={errors?.email}
        id="email" // required for autocomplete to work
        InputComponent={InputEmail}
        label={t('Email')}
        maxLength={CONTACT_INPUT_MAX_LENGTH}
        name="email" // required for onChange to work
        onChange={onInputChange}
        placeholder={t('Contact Email')}
        ref={emailInputRef}
        type="email"
        value={email}
      />
      <InputContactForm
        autoComplete="name"
        errorMessage={errors?.name}
        id="name" // required for autocomplete to work
        InputComponent={InputName}
        label={t('Name')}
        maxLength={CONTACT_INPUT_MAX_LENGTH}
        name="name" // required for onChange to work
        onChange={onInputChange}
        placeholder={t('Contact Name')}
        ref={nameInputRef}
        type="text"
        value={name}
      />
      <InputContactForm
        aria-label={t('Write a the body of your message send to Eden')}
        errorMessage={errors?.body}
        id="body"
        InputComponent={TextAreaBody}
        label={t('Message')}
        maxLength={CONTACT_BODY_MAX_LENGTH}
        name="body" // required for onChange to work
        onChange={onInputChange}
        placeholder={t('Write your message here...')}
        ref={bodyInputRef}
        rows={3}
        value={body}
      />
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
        onCancel={() => setShowCancelAlert(false)}
        onConfirm={cancelFormContact}
        showCancelButton
        text={t('Are you sure you want to cancel the message?')}
        title={t('Cancel the message?')}
      />
      <Alert
        cancelButtonText={t('No')}
        confirmButtonText={t('Yes')}
        isOpen={showSendAlert}
        onCancel={() => setShowSendAlert(false)}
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
