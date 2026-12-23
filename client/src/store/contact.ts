import { atom } from 'jotai';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { incognitoState } from './chat';
import { contactDeliveryState } from './delivery';
import { currentExchangeState } from './exchanges';
import { inputTypeState } from './input';

/** Whether the visitor writes to the owner of the CV, in place of asking a question. Never where nothing is sent. */
export const isContactFormOpenState = atom(
  (get) => !get(incognitoState) && get(inputTypeState).type === INPUT_TYPE.CONTACT_SIMPLE,
);

/**
 * The address that the server refused in the last message of the contact form, or null. It gives the form back with an
 * empty address: what the visitor sent tells which one it was.
 */
export const refusedAddressState = atom((get) => {
  const { data } = get(inputTypeState);
  const message = get(currentExchangeState)?.question?.content;
  const isAnswered = get(contactDeliveryState) === 'idle';
  if (!isAnswered || !get(isContactFormOpenState) || data.email !== '') return null;
  if (message?.type !== USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) return null;
  return message.content?.email ?? null;
});
