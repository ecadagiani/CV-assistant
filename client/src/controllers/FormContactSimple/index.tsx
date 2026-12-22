import type { ChangeEvent, SyntheticEvent } from 'react';

import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import CancelIcon from 'src/assets/icons/cancel.svg?react';
import SendIcon from 'src/assets/icons/send.svg?react';
import { useSetInputType } from 'src/chat/input';
import { useSocket } from 'src/chat/socket/useSocket';
import Alert from 'src/components/Alert';
import { CONTACT_BODY_MAX_LENGTH, CONTACT_INPUT_MAX_LENGTH, INPUT_TYPE } from 'src/constants';
import { incognitoState, isAwaitingAnswerState } from 'src/store/chat';
import { contactInputValueState, inputTypeState } from 'src/store/input';

import ContactField from './ContactField';
import { useFormContactSimpleErrors, useFormContactSimpleFocus, useTextAreaHeight } from './hooks';
import { ButtonContainer, CancelButton, Form, InputEmail, InputName, SubmitButton, TextAreaBody } from './styles';

function FormContactSimple() {
  const { t } = useTranslation();
  const { data: serverInputData } = useAtomValue(inputTypeState);
  const [inputValue, setInputValue] = useAtom(contactInputValueState); // { body: '', email: '', name: ''}
  const setInputType = useSetInputType();
  const { isConnected, sendCancelContactMessage, sendContactMessage } = useSocket();
  const isAwaitingAnswer = useAtomValue(isAwaitingAnswerState);
  const isIncognito = useAtomValue(incognitoState);
  // disables the buttons and guards the confirm handlers of their alerts; useSocket also drops every send in incognito
  const areButtonsDisabled = isAwaitingAnswer || !isConnected || isIncognito;

  // Alert show state
  const [showCancelAlert, setShowCancelAlert] = useState(false);
  const [showSendAlert, setShowSendAlert] = useState(false);

  // Input values
  const { body, email, name } = inputValue;

  // Errors management
  const { errors, findErrors, hasError, setErrors } = useFormContactSimpleErrors(email, name, body);

  // Focus management
  const { bodyInputRef, emailInputRef, focusFirstEmptyInput, formShake, nameInputRef } = useFormContactSimpleFocus();

  // Manage the height of the textarea
  useTextAreaHeight(bodyInputRef, body);

  // The server sent fields, which showInputState put in the inputs: focus the first field still empty
  useEffect(() => {
    if (serverInputData.name || serverInputData.body || serverInputData.email) focusFirstEmptyInput();
  }, [focusFirstEmptyInput, serverInputData]);

  const onInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setInputValue((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
  };

  const onSubmit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (hasError) {
      setErrors(findErrors(email, name, body));
      return;
    }
    if (areButtonsDisabled) return;
    setShowSendAlert(true);
  };

  const onCancel = () => {
    if (areButtonsDisabled) return;
    setShowCancelAlert(true);
  };

  const cancelFormContact = () => {
    // the switch back to the default form happens here, out of reach of the guard of useSocket
    if (areButtonsDisabled) return;
    setShowCancelAlert(false);
    setInputType(INPUT_TYPE.DEFAULT);
    sendCancelContactMessage();
  };

  const sendContactForm = () => {
    // a second click on Yes during the closing animation of the alert, once the first send disabled the input
    if (areButtonsDisabled) return;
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
        <CancelButton disabled={areButtonsDisabled} onClick={onCancel} type="button">
          <CancelIcon />
          {t('Cancel')}
        </CancelButton>
        <SubmitButton $formIsInvalid={hasError} disabled={areButtonsDisabled} type="submit">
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

export default FormContactSimple;
