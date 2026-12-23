import { createStore } from 'jotai';
import { beforeEach, describe, expect, it } from 'vitest';

import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import { answerState, incognitoState } from './chat.ts';
import { isContactFormOpenState, refusedAddressState } from './contact.ts';
import { showInputState } from './input.ts';
import { addMessageState } from './messages.ts';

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
  store.set(showInputState, { data: { email: '' }, type: INPUT_TYPE.CONTACT_SIMPLE });
});

describe('isContactFormOpenState', () => {
  it('is false where nothing is sent, whatever the server asks for', () => {
    expect(store.get(isContactFormOpenState)).toBe(true);

    store.set(incognitoState, true);
    expect(store.get(isContactFormOpenState)).toBe(false);
  });
});

describe('refusedAddressState', () => {
  it('gives the address of the message that the server sent back without it', () => {
    sendContact();
    store.set(showInputState, { data: { ...SENT, email: '' }, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(refusedAddressState)).toBe(SENT.email);
  });

  it('gives nothing for a form that opens empty', () => {
    expect(store.get(refusedAddressState)).toBeNull();
  });

  it('gives nothing while the message is on its way, nor when the server sends the whole message back', () => {
    sendContact();
    store.set(answerState, 'pending');
    expect(store.get(refusedAddressState)).toBeNull();

    store.set(answerState, 'none');
    store.set(showInputState, { data: SENT, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(store.get(refusedAddressState)).toBeNull();
  });
});
