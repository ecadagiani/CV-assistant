import { createStore } from 'jotai';
import { beforeEach, describe, expect, it } from 'vitest';

import type { UserMessage } from '@cv-assistant/contract/payloads.ts';

import type { OutgoingMessage } from './messages.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import { answerState } from './chat.ts';
import { connectionPhaseState } from './connection.ts';
import { contactDeliveryState, isAnswerMissingState } from './delivery.ts';
import { addMessageState, waitingMessageState } from './messages.ts';

const toMessage = (content: UserMessage): OutgoingMessage => ({
  content,
  date: new Date('2026-12-07T10:00:00.000Z'),
  id: 'message-1',
  isOwn: true,
  type: RESPONSE_TYPE.USER_MESSAGE,
});

const QUESTION = toMessage({
  content: { text: 'What does Alex do?' },
  language: 'en',
  type: USER_MESSAGE_TYPE.DEFAULT,
});
const CONTACT = toMessage({
  content: { body: 'Hello', email: 'visitor@example.test', name: 'Visitor' },
  language: 'en',
  type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
});

let store = createStore();

/** What the visitor sent, and the answer that they wait for. */
const send = (message: OutgoingMessage) => {
  store.set(addMessageState, message);
  store.set(answerState, 'pending');
};

beforeEach(() => {
  store = createStore();
});

describe('isAnswerMissingState', () => {
  it('is true from the silence of the server to its late answer', () => {
    send(QUESTION);
    expect(store.get(isAnswerMissingState)).toBe(false);

    store.set(answerState, 'missing');
    expect(store.get(isAnswerMissingState)).toBe(true);

    store.set(answerState, 'none');
    expect(store.get(isAnswerMissingState)).toBe(false);
  });

  it('stays false for the contact form, which says it itself', () => {
    send(CONTACT);
    store.set(answerState, 'missing');
    expect(store.get(isAnswerMissingState)).toBe(false);
  });

  it('is false once the visitor reads the start of an answer, not for a blank one', () => {
    const answer = (text: string) => ({
      content: { isVerified: false, text },
      date: QUESTION.date,
      id: 'answer',
      isOwn: false,
      type: RESPONSE_TYPE.LLM_RESPONSE,
    });
    send(QUESTION);
    store.set(answerState, 'missing');
    store.set(addMessageState, answer(' '));
    expect(store.get(isAnswerMissingState)).toBe(true);

    store.set(addMessageState, answer('Alex'));
    expect(store.get(isAnswerMissingState)).toBe(false);
  });
});

describe('contactDeliveryState', () => {
  it('is sending until the answer, and unconfirmed when none comes', () => {
    expect(store.get(contactDeliveryState)).toBe('idle');

    send(CONTACT);
    expect(store.get(contactDeliveryState)).toBe('sending');

    store.set(answerState, 'missing');
    expect(store.get(contactDeliveryState)).toBe('unconfirmed');

    store.set(answerState, 'none');
    expect(store.get(contactDeliveryState)).toBe('idle');
  });

  it('is unconfirmed while the message waits for the connection, or its answer does', () => {
    store.set(waitingMessageState, CONTACT);
    expect(store.get(contactDeliveryState)).toBe('unconfirmed');

    store.set(waitingMessageState, null);
    send(CONTACT);
    store.set(connectionPhaseState, 'lost');
    expect(store.get(contactDeliveryState)).toBe('unconfirmed');
  });

  it('is idle whatever becomes of a question: the form that opens then has sent nothing', () => {
    send(QUESTION);
    expect(store.get(contactDeliveryState)).toBe('idle');
    store.set(answerState, 'missing');
    expect(store.get(contactDeliveryState)).toBe('idle');
    store.set(waitingMessageState, { ...QUESTION, id: 'question-2' });
    expect(store.get(contactDeliveryState)).toBe('idle');
  });
});
