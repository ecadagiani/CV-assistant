/** What the visitor types: a question, a command, or the fields of the contact form. */
import { atom } from 'jotai';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { DEFAULT_INPUT, INPUT_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { lastVisitorMessageTypeState } from './exchanges';

export const currentInputState = atom<ChatInput>(DEFAULT_INPUT);

/** Typed alone in the question field, it opens the menu of commands. */
export const COMMAND_PREFIX = '/';

type InputValue = {
  /** A slash added in front of a question does not make it a command. */
  isCommand?: boolean | undefined;
  /** Given by the link that filled the field. */
  payload?: string | undefined;
  value: string;
};

export const questionValueState = atom<InputValue>({ value: '' });

/** Write-only: once the visitor types, the text is no longer that of a link, and loses its payload. */
export const typeTextState = atom(null, (get, set, value: string) => {
  const isCommand =
    value === COMMAND_PREFIX || (get(questionValueState).isCommand === true && value.startsWith(COMMAND_PREFIX));
  set(questionValueState, { isCommand, value });
});

export const EMPTY_CONTACT = { body: '', email: '', name: '' };

/** What the visitor typed in the contact form: a draft, kept until the message is sent. */
export const contactInputValueState = atom(EMPTY_CONTACT);

export const isContactEmptyState = atom((get) =>
  Object.values(get(contactInputValueState)).every((text) => text.trim() === ''),
);

/** Write-only: shows the form that the visitor asks for. What they typed in either form stays. */
export const chooseInputState = atom(null, (_get, set, type: ChatInput['type']) => {
  set(currentInputState, { data: {}, type });
});

/** Write-only: shows the form that the server asks for. */
export const showInputState = atom(null, (get, set, input: ChatInput) => {
  const lastMessage = get(lastVisitorMessageTypeState);
  // the page closed the form without waiting for this answer: the visitor may have opened it again since
  if (lastMessage === USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL) return;

  if (input.type !== INPUT_TYPE.CONTACT_SIMPLE) {
    // the server took the message: the next one starts empty
    if (lastMessage === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) set(contactInputValueState, EMPTY_CONTACT);
  } else if (get(isContactEmptyState)) {
    // a late refusal must not erase what the visitor is correcting
    const { body = '', email = '', name = '' } = input.data;
    set(contactInputValueState, { body, email, name });
  }
  set(currentInputState, input);
});
