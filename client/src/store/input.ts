import { atom } from 'jotai';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { currentExchangeState } from './exchanges';

export const inputTypeState = atom<ChatInput>({ data: {}, type: INPUT_TYPE.DEFAULT });

/** Alone in the field of the question, it opens the menu: what follows names a command. */
export const COMMAND_PREFIX = '/';

type InputValue = {
  /** The field holds the name of a command. A slash put in front of a question leaves it a question. */
  isCommand?: boolean | undefined;
  /** Of the link that filled the field. */
  payload?: string | undefined;
  value: string;
};

/** What the field of the question holds. */
export const defaultInputValueState = atom<InputValue>({ value: '' });

/** Write-only: what the visitor types is no longer the text of the link that filled the field, whose payload goes. */
export const typeTextState = atom(null, (get, set, value: string) => {
  const isCommand =
    value === COMMAND_PREFIX || (get(defaultInputValueState).isCommand === true && value.startsWith(COMMAND_PREFIX));
  set(defaultInputValueState, { isCommand, value });
});

export const EMPTY_CONTACT = { body: '', email: '', name: '' };

/** Fields typed in the contact form. They stay when the visitor cancels it, until the message is sent: a draft. */
export const contactInputValueState = atom(EMPTY_CONTACT);

/** Whether there is nothing to lose in the contact form. */
export const isContactEmptyState = atom((get) =>
  Object.values(get(contactInputValueState)).every((text) => text.trim() === ''),
);

/** Write-only: shows a form without a word of the server. What the visitor typed in both stays. */
export const chooseInputState = atom(null, (_get, set, type: ChatInput['type']) => {
  set(inputTypeState, { data: {}, type });
});

/** Shows the form the server asks for. */
export const showInputState = atom(null, (get, set, input: ChatInput) => {
  const lastMessage = get(currentExchangeState)?.question?.content.type;
  // the page closed the form without waiting for this answer: the visitor can have opened it again since
  if (lastMessage === USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL) return;

  if (input.type !== INPUT_TYPE.CONTACT_SIMPLE) {
    // the server took the message: the next one starts empty
    if (lastMessage === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) set(contactInputValueState, EMPTY_CONTACT);
  } else if (get(isContactEmptyState)) {
    // only then: a refusal that comes late would erase what the visitor corrects
    const knownFields = Object.fromEntries(Object.entries(input.data).filter(([, text]) => text));
    set(contactInputValueState, { ...EMPTY_CONTACT, ...knownFields });
  }
  set(inputTypeState, input);
});
