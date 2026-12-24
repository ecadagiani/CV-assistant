import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { answerState } from './answer';
import { isContactFormOpenState, refusedAddressState } from './contact';
import { currentInputState } from './input';
import { messagesState } from './messages';
import { isReadOnlyState } from './urlFlags';

const FIELDS = { body: 'Hello', email: 'sam@example.test', name: 'Sam' };

describe('isContactFormOpenState', () => {
  it('should be true when the contact form takes the place of the question', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(isContactFormOpenState)).toBe(true);
  });

  it('should be false when the conversation is only read', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    store.set(isReadOnlyState, true);

    expect(store.get(isContactFormOpenState)).toBe(false);
  });
});

describe('refusedAddressState', () => {
  it('should give the address when the server refused it', () => {
    const store = createStore();
    store.set(currentInputState, { data: FIELDS, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(refusedAddressState)).toBe('sam@example.test');
  });

  it('should be null when the server gives the form back for another reason', () => {
    const store = createStore();
    store.set(currentInputState, { data: FIELDS, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(refusedAddressState)).toBeNull();
  });

  it('should be null when the corrected message is on its way', () => {
    const store = createStore();
    store.set(currentInputState, { data: FIELDS, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });
    store.set(messagesState, [
      {
        content: { content: FIELDS, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
        date: new Date('2026-12-07T10:00:00.000Z'),
        id: 'corrected-message',
        isOwn: true,
        type: RESPONSE_TYPE.USER_MESSAGE,
      },
    ]);
    store.set(answerState, 'pending');

    expect(store.get(refusedAddressState)).toBeNull();
  });
});
