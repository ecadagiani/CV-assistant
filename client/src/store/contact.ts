import { atom } from 'jotai';

import { INPUT_TYPE } from 'src/constants';

import { contactDeliveryState } from './delivery';
import { currentInputState } from './input';
import { isReadOnlyState } from './urlFlags';

/** Whether the visitor writes a message to the owner of the CV instead of a question. */
export const isContactFormOpenState = atom(
  (get) => !get(isReadOnlyState) && get(currentInputState).type === INPUT_TYPE.CONTACT_SIMPLE,
);

/** The email address that the server refused. Null without one, and while a corrected message is on its way. */
export const refusedAddressState = atom((get) => {
  const input = get(currentInputState);
  const isAnswered = get(contactDeliveryState) === 'idle';
  if (!isAnswered || input.type !== INPUT_TYPE.CONTACT_SIMPLE || input.refusedField !== 'email') return null;
  return input.data.email ?? null;
});
