import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { USER_MESSAGE_TYPE } from 'src/constants';

import { storedLlmText, storedQuestion } from '../../test/helpers/textMessages';
import { answerState } from './answer';
import { connectionPhaseState } from './connection';
import { contactDeliveryState, isAnswerMissingState } from './delivery';
import { messagesState, waitingMessageState } from './messages';

const QUESTION = storedQuestion('question', 'What does Alex do?');

const CONTACT = {
  ...QUESTION,
  content: {
    content: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
    language: 'en',
    type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
  },
};

describe('isAnswerMissingState', () => {
  it.each([
    [false, 'pending'],
    [true, 'missing'],
    [false, 'none'],
  ] as const)('should be %s when the answer to a question is %s', (expected, answer) => {
    const store = createStore();
    store.set(messagesState, [QUESTION]);
    store.set(answerState, answer);

    expect(store.get(isAnswerMissingState)).toBe(expected);
  });

  it('should be false when the contact form is what got no answer', () => {
    const store = createStore();
    store.set(messagesState, [CONTACT]);
    store.set(answerState, 'missing');

    expect(store.get(isAnswerMissingState)).toBe(false);
  });

  it.each([
    [true, ' '],
    [false, 'Alex builds'],
  ])('should be %s when the LLM stopped after writing %j', (expected, text) => {
    const store = createStore();
    store.set(messagesState, [QUESTION, storedLlmText('answer', text)]);
    store.set(answerState, 'missing');

    expect(store.get(isAnswerMissingState)).toBe(expected);
  });
});

describe('contactDeliveryState', () => {
  it.each([
    ['sending', 'pending'],
    ['unconfirmed', 'missing'],
    ['idle', 'none'],
  ] as const)('should be %s when the answer to the contact form is %s', (expected, answer) => {
    const store = createStore();
    store.set(messagesState, [CONTACT]);
    store.set(answerState, answer);

    expect(store.get(contactDeliveryState)).toBe(expected);
  });

  it('should be unconfirmed when the message waits for the connection', () => {
    const store = createStore();
    store.set(waitingMessageState, CONTACT);

    expect(store.get(contactDeliveryState)).toBe('unconfirmed');
  });

  it('should be unconfirmed when the connection is lost before the answer', () => {
    const store = createStore();
    store.set(messagesState, [CONTACT]);
    store.set(answerState, 'pending');
    store.set(connectionPhaseState, 'lost');

    expect(store.get(contactDeliveryState)).toBe('unconfirmed');
  });

  it.each(['pending', 'missing'] as const)('should be idle when the answer to a question is %s', (answer) => {
    const store = createStore();
    store.set(messagesState, [QUESTION]);
    store.set(answerState, answer);

    expect(store.get(contactDeliveryState)).toBe('idle');
  });
});
