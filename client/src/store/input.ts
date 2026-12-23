import { atom } from 'jotai';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE } from 'src/constants';

export const inputTypeState = atom<ChatInput>({ data: {}, type: INPUT_TYPE.DEFAULT });

/** Text typed in the default form: { value, payload } */
export const defaultInputValueState = atom<{ payload?: string | undefined; value: string }>({ value: '' });

export const EMPTY_CONTACT = { body: '', email: '', name: '' };

/** Fields typed in the contact form: { body, email, name } */
export const contactInputValueState = atom(EMPTY_CONTACT);

/**
 * Shows the form the server asks for. The contact form opens with the fields the server knows, the others empty.
 * When it is already open and the server sends a field again, that field replaces what the visitor typed. An empty or
 * absent one replaces nothing: the server empties the address that it refuses, and the visitor corrects theirs.
 */
export const showInputState = atom(null, (get, set, input: ChatInput) => {
  if (input.type === INPUT_TYPE.CONTACT_SIMPLE) {
    const previous =
      get(inputTypeState).type === INPUT_TYPE.CONTACT_SIMPLE ? get(contactInputValueState) : EMPTY_CONTACT;
    const { body, email, name } = input.data;
    /* eslint-disable @typescript-eslint/prefer-nullish-coalescing -- an empty field is kept too: see above */
    set(contactInputValueState, {
      body: body || previous.body,
      email: email || previous.email,
      name: name || previous.name,
    });
    /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */
  }
  set(inputTypeState, input);
});
