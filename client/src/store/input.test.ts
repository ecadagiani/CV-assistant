import { createStore } from 'jotai';
import { beforeEach, describe, expect, it } from 'vitest';

import type { UserMessage } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import { contactInputValueState, inputTypeState, showInputState } from './input.ts';
import { addMessageState } from './messages.ts';

const contact = (data: { body?: string; email?: string; name?: string }) => ({
  data,
  type: INPUT_TYPE.CONTACT_SIMPLE,
});
const DEFAULT_INPUT = { data: {}, type: INPUT_TYPE.DEFAULT };
const TYPED = { body: 'Hello', email: 'typed@example.test', name: 'Sam' };

let store = createStore();

const send = (content: UserMessage) => {
  store.set(addMessageState, {
    content,
    date: new Date('2026-12-07T10:00:00.000Z'),
    id: 'message-1',
    isOwn: true,
    type: RESPONSE_TYPE.USER_MESSAGE,
  });
};

beforeEach(() => {
  store = createStore();
});

describe('showInputState', () => {
  it('opens the contact form with the fields the server knows, the others empty', () => {
    store.set(showInputState, contact({ email: 'sam@example.test' }));

    expect(store.get(inputTypeState)).toStrictEqual(contact({ email: 'sam@example.test' }));
    expect(store.get(contactInputValueState)).toStrictEqual({ body: '', email: 'sam@example.test', name: '' });
  });

  it('fills no field once the visitor typed in one: a refusal can come late', () => {
    store.set(contactInputValueState, { ...TYPED, body: '' });

    store.set(showInputState, contact({ body: 'An earlier text', email: '', name: 'Sam Visitor' }));

    expect(store.get(contactInputValueState)).toStrictEqual({ ...TYPED, body: '' });
  });

  it('leaves the form that the visitor opened again before the answer to its cancellation', () => {
    store.set(contactInputValueState, TYPED);
    store.set(inputTypeState, contact({}));
    send({ content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL });

    store.set(showInputState, DEFAULT_INPUT);

    expect(store.get(inputTypeState)).toStrictEqual(contact({}));
    expect(store.get(contactInputValueState)).toStrictEqual(TYPED);
  });

  it('empties the form once the server took its message', () => {
    store.set(contactInputValueState, TYPED);
    send({ content: TYPED, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND });

    store.set(showInputState, DEFAULT_INPUT);

    expect(store.get(contactInputValueState)).toStrictEqual({ body: '', email: '', name: '' });
  });
});
