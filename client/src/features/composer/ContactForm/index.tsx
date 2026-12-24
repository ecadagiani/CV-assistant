import type { ParseKeys } from 'i18next';
import type { KeyboardEvent, SyntheticEvent } from 'react';

import { useAtomValue } from 'jotai';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { ContactDelivery } from 'src/store/delivery';

import { CONTACT_BODY_MAX_LENGTH, CONTACT_INPUT_MAX_LENGTH } from 'src/constants';
import { isContactEmptyState } from 'src/store/input';
import Glyph from 'src/ui/Glyph';
import Waiting from 'src/ui/Waiting';
import { isComposing } from 'src/utils/keyboard';

import ContactField from './ContactField';
import * as Styled from './styles';
import { useContactForm } from './useContactForm';

const SEND_LABELS: Record<ContactDelivery, ParseKeys> = {
  idle: 'Send',
  sending: 'Sending',
  unconfirmed: 'Send again',
};

/** A message to the owner of the CV, in place of the replies and the question field. */
function ContactForm() {
  const { t } = useTranslation();
  const titleId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const isEmpty = useAtomValue(isContactEmptyState);
  const { cancel, checkAddress, delivery, getFieldProps, send } = useContactForm(formRef);
  const isSending = delivery === 'sending';

  const closeEmptyForm = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isEmpty && !isComposing(event.nativeEvent)) cancel();
  };

  return (
    <Styled.Form
      aria-labelledby={titleId}
      noValidate
      onKeyDown={closeEmptyForm}
      onSubmit={(event: SyntheticEvent) => {
        event.preventDefault();
        send();
      }}
      ref={formRef}
    >
      <Styled.Title id={titleId}>{t('Write to Eden')}</Styled.Title>
      <Styled.Fields>
        <ContactField
          {...getFieldProps('name')}
          autoComplete="name"
          label={t('Name')}
          maxLength={CONTACT_INPUT_MAX_LENGTH}
          type="text"
        />
        <ContactField
          {...getFieldProps('email')}
          autoComplete="email"
          label={t('Email address')}
          maxLength={CONTACT_INPUT_MAX_LENGTH}
          onBlur={checkAddress}
          type="email"
        />
        <ContactField
          {...getFieldProps('body')}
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
