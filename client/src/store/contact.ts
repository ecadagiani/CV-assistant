import { atom } from 'jotai';

import { INPUT_TYPE } from 'src/constants';

import { incognitoState } from './chat';
import { contactDeliveryState } from './delivery';
import { inputTypeState } from './input';

/** Whether the visitor writes to the owner of the CV, in place of asking a question. Never where nothing is sent. */
export const isContactFormOpenState = atom(
  (get) => !get(incognitoState) && get(inputTypeState).type === INPUT_TYPE.CONTACT_SIMPLE,
);

/** The address that the server refused in the last message of the contact form, or null. */
export const refusedAddressState = atom((get) => {
  const input = get(inputTypeState);
  const isAnswered = get(contactDeliveryState) === 'idle';
  if (!isAnswered || input.type !== INPUT_TYPE.CONTACT_SIMPLE || input.refusedField !== 'email') return null;
  return input.data.email ?? null;
});
