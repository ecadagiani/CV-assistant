import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { storedLlmText, storedQuestion, storedText } from '../../test/helpers/textMessages';
import {
  answerState,
  awaitMissingAnswerAction,
  isSendingBlockedState,
  isWaitingVisibleState,
  streamingMessageIdState,
} from './answer';
import { connectionPhaseState } from './connection';
import { messagesState, waitingMessageState } from './messages';

const QUESTION = storedQuestion('question', 'What does Alex do?');

describe('awaitMissingAnswerAction', () => {
  it.each([
    ['pending', 'missing'],
    ['pending', 'pending'],
    ['none', 'none'],
  ] as const)('should leave the answer %s when it was %s', (expected, answer) => {
    const store = createStore();
    store.set(answerState, answer);

    store.set(awaitMissingAnswerAction);

    expect(store.get(answerState)).toBe(expected);
  });
});

describe('isSendingBlockedState', () => {
  it.each([
    [false, 'none', 'open'],
    [true, 'pending', 'open'],
    [false, 'missing', 'open'],
    [false, 'pending', 'lost'],
  ] as const)('should be %s when the answer is %s and the connection %s', (expected, answer, phase) => {
    const store = createStore();
    store.set(answerState, answer);
    store.set(connectionPhaseState, phase);

    expect(store.get(isSendingBlockedState)).toBe(expected);
  });

  it('should be true when the last message has not left', () => {
    const store = createStore();
    store.set(waitingMessageState, QUESTION);

    expect(store.get(isSendingBlockedState)).toBe(true);
  });
});

describe('streamingMessageIdState', () => {
  it('should give the last message when its text is being written', () => {
    const store = createStore();
    store.set(messagesState, [QUESTION, storedLlmText('answer', 'Alex')]);
    store.set(answerState, 'pending');

    store.set(streamingMessageIdState, 'answer');

    expect(store.get(streamingMessageIdState)).toBe('answer');
  });

  it('should be null when the stream stopped and the answer is no longer awaited', () => {
    const store = createStore();
    store.set(messagesState, [QUESTION, storedLlmText('answer', 'Alex')]);
    store.set(answerState, 'missing');

    store.set(streamingMessageIdState, 'answer');

    expect(store.get(streamingMessageIdState)).toBeNull();
  });

  it('should be null when another message came after the text', () => {
    const store = createStore();
    store.set(messagesState, [QUESTION, storedLlmText('answer', 'Alex'), storedText('error', 'An error occurred.')]);
    store.set(answerState, 'pending');

    store.set(streamingMessageIdState, 'answer');

    expect(store.get(streamingMessageIdState)).toBeNull();
  });
});

describe('isWaitingVisibleState', () => {
  it.each([
    [false, 'none', 'open'],
    [true, 'pending', 'open'],
    [true, 'pending', 'lost'],
    [false, 'pending', 'failed'],
    [false, 'missing', 'open'],
  ] as const)('should be %s when the answer is %s and the connection %s', (expected, answer, phase) => {
    const store = createStore();
    store.set(answerState, answer);
    store.set(connectionPhaseState, phase);

    expect(store.get(isWaitingVisibleState)).toBe(expected);
  });

  it('should be true when the question waits for the conversation to open', () => {
    const store = createStore();
    store.set(waitingMessageState, QUESTION);

    expect(store.get(isWaitingVisibleState)).toBe(true);
  });

  it('should be false when the text of the answer is being written', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [QUESTION, storedLlmText('answer', 'Alex')]);
    store.set(answerState, 'pending');
    store.set(streamingMessageIdState, 'answer');

    expect(store.get(isWaitingVisibleState)).toBe(false);
  });
});
