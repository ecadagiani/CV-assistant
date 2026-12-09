import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE } from 'src/constants';

export const inputTypeState = atomWithReset<ChatInput>({
  data: {},
  type: INPUT_TYPE.DEFAULT,
});

/** Text typed in the default form: { value, payload } */
export const defaultInputValueState = atom<{ payload?: string | undefined; value: string }>({ value: '' });

const EMPTY_CONTACT = { body: '', email: '', name: '' };

/** Fields typed in the contact form: { body, email, name } */
export const contactInputValueState = atom(EMPTY_CONTACT);

/**
 * Shows the form the server asks for. The contact form opens with the fields the server knows, the others empty.
 * When it is already open and the server sends a field again, that field replaces what the visitor typed, and the
 * other fields are kept.
 */
export const showInputState = atom(null, (get, set, input: ChatInput) => {
  if (input.type === INPUT_TYPE.CONTACT_SIMPLE) {
    const previous =
      get(inputTypeState).type === INPUT_TYPE.CONTACT_SIMPLE ? get(contactInputValueState) : EMPTY_CONTACT;
    const { body, email, name } = input.data;
    set(
      contactInputValueState,
      body || email || name
        ? { body: body ?? previous.body, email: email ?? previous.email, name: name ?? previous.name }
        : previous,
    );
  }
  set(inputTypeState, input);
});
