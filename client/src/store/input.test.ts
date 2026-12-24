import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { storedQuestion } from '../../test/helpers/textMessages';
import {
  chooseInputState,
  contactInputValueState,
  currentInputState,
  isContactEmptyState,
  questionValueState,
  showInputState,
  typeTextState,
} from './input';
import { messagesState } from './messages';

const TYPED = { body: 'Hello', email: 'typed@example.test', name: 'Sam' };

const CANCELLED_CONTACT = {
  ...storedQuestion('message-1', ''),
  content: { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
};

const SENT_CONTACT = {
  ...storedQuestion('message-1', ''),
  content: { content: TYPED, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
};

describe('typeTextState', () => {
  it('should start a command when the visitor types a slash alone', () => {
    const store = createStore();

    store.set(typeTextState, '/');

    expect(store.get(questionValueState)).toStrictEqual({ isCommand: true, value: '/' });
  });

  it('should go on with the command when the visitor types its name', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/' });

    store.set(typeTextState, '/theme');

    expect(store.get(questionValueState)).toStrictEqual({ isCommand: true, value: '/theme' });
  });

  it('should turn back into a question when the visitor deletes the slash of the command', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/theme' });

    store.set(typeTextState, 'theme');

    expect(store.get(questionValueState)).toStrictEqual({ isCommand: false, value: 'theme' });
  });

  it('should leave a question a question when the visitor puts a slash in front of it', () => {
    const store = createStore();
    store.set(questionValueState, { value: 'What?' });

    store.set(typeTextState, '/What?');

    expect(store.get(questionValueState)).toStrictEqual({ isCommand: false, value: '/What?' });
  });

  it('should drop the payload of a link when the visitor edits its text', () => {
    const store = createStore();
    store.set(questionValueState, { payload: 'skills', value: 'Show the skills' });

    store.set(typeTextState, 'Show the skills of Alex');

    expect(store.get(questionValueState)).toStrictEqual({ isCommand: false, value: 'Show the skills of Alex' });
  });
});

describe('isContactEmptyState', () => {
  it.each([
    [true, { body: ' ', email: '', name: '' }],
    [false, { body: '', email: '', name: 'Sam' }],
  ])('should be %s when the form holds %o', (expected, fields) => {
    const store = createStore();
    store.set(contactInputValueState, fields);

    expect(store.get(isContactEmptyState)).toBe(expected);
  });
});

describe('chooseInputState', () => {
  it('should show the form without what the server knew of the last one', () => {
    const store = createStore();
    store.set(currentInputState, { data: TYPED, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });

    store.set(chooseInputState, INPUT_TYPE.CONTACT_SIMPLE);

    expect(store.get(currentInputState)).toStrictEqual({ data: {}, type: 'CONTACT_SIMPLE' });
  });
});

describe('showInputState', () => {
  it('should fill the contact form with the fields that the server knows', () => {
    const store = createStore();

    store.set(showInputState, { data: { email: 'sam@example.test' }, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(contactInputValueState)).toStrictEqual({ body: '', email: 'sam@example.test', name: '' });
  });

  it('should keep what the visitor typed when a refusal comes late', () => {
    const store = createStore();
    store.set(contactInputValueState, TYPED);

    store.set(showInputState, { data: { body: 'An earlier text' }, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(contactInputValueState)).toStrictEqual(TYPED);
  });

  it('should empty the contact form when the server took its message', () => {
    const store = createStore();
    store.set(contactInputValueState, TYPED);
    store.set(messagesState, [SENT_CONTACT]);

    store.set(showInputState, { data: {}, type: INPUT_TYPE.DEFAULT });

    expect(store.get(contactInputValueState)).toStrictEqual({ body: '', email: '', name: '' });
  });

  it('should keep the draft of the contact form when the server took no message', () => {
    const store = createStore();
    store.set(contactInputValueState, TYPED);

    store.set(showInputState, { data: {}, type: INPUT_TYPE.DEFAULT });

    expect(store.get(contactInputValueState)).toStrictEqual(TYPED);
  });

  it('should leave the form open when the visitor opened it again before the answer to its cancellation', () => {
    const store = createStore();
    store.set(messagesState, [CANCELLED_CONTACT]);
    store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    store.set(showInputState, { data: {}, type: INPUT_TYPE.DEFAULT });

    expect(store.get(currentInputState)).toStrictEqual({ data: {}, type: 'CONTACT_SIMPLE' });
  });
});
