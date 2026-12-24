import type { ParseKeys } from 'i18next';
import type { KeyboardEvent, SyntheticEvent } from 'react';

import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ContactDelivery } from 'src/store/delivery';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { useFocusAfterPress } from 'src/chat/inputFocus';
import { CONTACT_BODY_MAX_LENGTH, CONTACT_INPUT_MAX_LENGTH, INPUT_TYPE } from 'src/constants';
import { refusedAddressState } from 'src/store/contact';
import { contactDeliveryState } from 'src/store/delivery';
import { chooseInputState, contactInputValueState, isContactEmptyState } from 'src/store/input';
import Glyph from 'src/ui/Glyph';
import Waiting from 'src/ui/Waiting';
import { isComposing } from 'src/utils/keyboard';

import type { ContactErrors, ContactFieldName } from './validateContact';

import ContactField from './ContactField';
import * as Styled from './styles';
import { useContactFormFocus } from './useContactFormFocus';
import { validateContact } from './validateContact';

/** From top to bottom: the first wrong one takes the focus. */
const FIELDS: ContactFieldName[] = ['name', 'email', 'body'];

const SEND_LABELS: Record<ContactDelivery, ParseKeys> = {
  idle: 'Send',
  sending: 'Sending',
  unconfirmed: 'Send again',
};

/** A message to the owner of the CV, in place of the replies and of the input. The server says what became of it. */
function ContactForm() {
  const { t } = useTranslation();
  const titleId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useAtom(contactInputValueState);
  const isEmpty = useAtomValue(isContactEmptyState);
  const delivery = useAtomValue(contactDeliveryState);
  const refusedAddress = useAtomValue(refusedAddressState);
  const chooseInput = useSetAtom(chooseInputState);
  const { sendCancelContactMessage, sendContactMessage } = useConversationActions();
  const focusAfterPress = useFocusAfterPress();
  const [isAddressLeft, setIsAddressLeft] = useState(false);
  const [isSendTried, setIsSendTried] = useState(false);

  const isSending = delivery === 'sending';
  const address = values.email.trim();
  const isAddressRefused = address !== '' && address === refusedAddress;
  const focusField = useContactFormFocus(formRef, isAddressRefused);

  // an empty field is an error only once the visitor sends: before that, they have not come to it
  const errors = validateContact(values);
  const isAddressChecked = isSendTried || (isAddressLeft && address !== '');
  const shownErrors: ContactErrors = {
    ...(isSendTried ? errors : {}),
    email: isAddressRefused ? 'This address is not accepted' : isAddressChecked ? errors.email : undefined,
  };

  const send = (event: SyntheticEvent) => {
    event.preventDefault();
    if (isSending) return;
    setIsSendTried(true);
    const wrongField = FIELDS.find((field) => errors[field]);
    if (wrongField) focusField(wrongField);
    else sendContactMessage({ body: values.body.trim(), email: address, name: values.name.trim() });
  };

  const cancel = () => {
    if (isSending) return;
    focusAfterPress(() => {
      sendCancelContactMessage();
      chooseInput(INPUT_TYPE.DEFAULT);
    });
  };

  const closeEmptyForm = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || isComposing(event.nativeEvent)) return;
    if (isEmpty) cancel();
  };

  const fieldProps = (name: ContactFieldName) => {
    const error = shownErrors[name];
    return {
      error: error && t(error),
      name,
      onChange: (value: string) => {
        setValues((previous) => ({ ...previous, [name]: value }));
      },
      readOnly: isSending,
      value: values[name],
    };
  };

  return (
    <Styled.Form aria-labelledby={titleId} noValidate onKeyDown={closeEmptyForm} onSubmit={send} ref={formRef}>
      <Styled.Title id={titleId}>{t('Write to Eden')}</Styled.Title>
      <Styled.Fields>
        <ContactField
          {...fieldProps('name')}
          autoComplete="name"
          label={t('Name')}
          maxLength={CONTACT_INPUT_MAX_LENGTH}
          type="text"
        />
        <ContactField
          {...fieldProps('email')}
          autoComplete="email"
          label={t('Email address')}
          maxLength={CONTACT_INPUT_MAX_LENGTH}
          onBlur={() => {
            setIsAddressLeft(address !== '');
          }}
          type="email"
        />
        <ContactField
          {...fieldProps('body')}
          label={t('Message')}
          maxLength={CONTACT_BODY_MAX_LENGTH}
          type="textarea"
        />
      </Styled.Fields>
      {delivery === 'unconfirmed' && (
        <Styled.Failure role="alert">
          <Glyph name="close" /> {t('No confirmation of sending')}
        </Styled.Failure>
      )}
      <Styled.Buttons>
        {isSending && <Waiting />}
        <Styled.CancelButton aria-disabled={isSending} onClick={cancel} type="button">
          {t('Cancel')}
        </Styled.CancelButton>
        <Styled.SendButton aria-disabled={isSending} type="submit">
          {t(SEND_LABELS[delivery])}
        </Styled.SendButton>
      </Styled.Buttons>
    </Styled.Form>
  );
}

export default ContactForm;
