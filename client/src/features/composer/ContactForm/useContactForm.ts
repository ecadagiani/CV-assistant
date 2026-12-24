import type { RefObject } from 'react';

import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { useFocusAfterPress } from 'src/chat/inputFocus';
import { INPUT_TYPE } from 'src/constants';
import { refusedAddressState } from 'src/store/contact';
import { contactDeliveryState } from 'src/store/delivery';
import { chooseInputState, contactInputValueState } from 'src/store/input';

import type { ContactFieldName } from './contactErrors';

import { getShownErrors, validateContact } from './contactErrors';
import { useContactFormFocus } from './useContactFormFocus';

/** The draft of the message, its errors, and what the visitor can do with it. */
export function useContactForm(formRef: RefObject<HTMLFormElement | null>) {
  const { t } = useTranslation();
  const [values, setValues] = useAtom(contactInputValueState);
  const delivery = useAtomValue(contactDeliveryState);
  const refusedAddress = useAtomValue(refusedAddressState);
  const chooseInput = useSetAtom(chooseInputState);
  const { sendCancelContactMessage, sendContactMessage } = useConversationActions();
  const focusAfterPress = useFocusAfterPress();
  const [isAddressVisited, setIsAddressVisited] = useState(false);
  const [isSendTried, setIsSendTried] = useState(false);

  const isSending = delivery === 'sending';
  const address = values.email.trim();
  const isAddressRefused = address !== '' && address === refusedAddress;
  const errors = getShownErrors(values, { isAddressRefused, isAddressVisited, isSendTried });
  const focusFirstField = useContactFormFocus(formRef, isAddressRefused);

  const send = () => {
    if (isSending) return;
    setIsSendTried(true);
    const wrongFields = Object.keys(validateContact(values));
    if (wrongFields.length > 0) focusFirstField(wrongFields);
    else sendContactMessage({ body: values.body.trim(), email: address, name: values.name.trim() });
  };

  const cancel = () => {
    if (isSending) return;
    focusAfterPress(() => {
      sendCancelContactMessage();
      chooseInput(INPUT_TYPE.DEFAULT);
    });
  };

  const checkAddress = () => {
    setIsAddressVisited(address !== '');
  };

  const getFieldProps = (name: ContactFieldName) => {
    const error = errors[name];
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

  return { cancel, checkAddress, delivery, getFieldProps, send };
}
