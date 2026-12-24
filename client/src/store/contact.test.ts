import { createStore } from 'jotai';
import { beforeEach, describe, expect, it } from 'vitest';

import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { answerState } from './answer';
import { isContactFormOpenState, refusedAddressState } from './contact';
import { showInputState } from './input';
import { addMessageState } from './messages';
import { isReadOnlyState } from './urlFlags';

const SENT = { body: 'Hello', email: 'sam@example.test', name: 'Sam' };

let store = createStore();

const sendContact = () => {
  store.set(addMessageState, {
    content: { content: SENT, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
    date: new Date('2026-12-07T10:00:00.000Z'),
    id: 'message-1',
    isOwn: true,
    type: RESPONSE_TYPE.USER_MESSAGE,
  });
};

beforeEach(() => {
  store = createStore();
  store.set(showInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
});

describe('isContactFormOpenState', () => {
  it('is false where nothing is sent, whatever the server asks for', () => {
    expect(store.get(isContactFormOpenState)).toBe(true);

    store.set(isReadOnlyState, true);
    expect(store.get(isContactFormOpenState)).toBe(false);
  });
});

describe('refusedAddressState', () => {
  const REFUSAL = { data: SENT, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE } as const;

  it('gives the address that the server names as refused', () => {
    store.set(showInputState, REFUSAL);

    expect(store.get(refusedAddressState)).toBe(SENT.email);
  });

  it('gives nothing for a form that opens empty', () => {
    expect(store.get(refusedAddressState)).toBeNull();
  });

  it('gives nothing while the next message is on its way', () => {
    store.set(showInputState, REFUSAL);
    sendContact();
    store.set(answerState, 'pending');

    expect(store.get(refusedAddressState)).toBeNull();
  });

  it('gives nothing when the server gives the form back for another reason', () => {
    store.set(showInputState, { data: SENT, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(refusedAddressState)).toBeNull();
  });
});
