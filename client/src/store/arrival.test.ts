import { createStore } from 'jotai';
import { beforeEach, describe, expect, it } from 'vitest';

import type { ChatMessage } from './messages.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import { isArrivalState } from './arrival.ts';
import { conversationIdState } from './chat.ts';
import { connectionPhaseState } from './connection.ts';
import { messagesState } from './messages.ts';

const DATE = new Date('2026-12-07T10:00:00.000Z');
const OPENING: ChatMessage = {
  content: { type: USER_MESSAGE_TYPE.INITIATE },
  date: DATE,
  id: 'opening',
  isOwn: true,
  type: RESPONSE_TYPE.USER_MESSAGE,
};
const GREETING: ChatMessage = {
  content: 'Hello',
  date: DATE,
  id: 'greeting',
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
};
const QUESTION: ChatMessage = {
  ...OPENING,
  content: { content: { text: 'What does Alex do?' }, type: USER_MESSAGE_TYPE.DEFAULT },
  id: 'question',
};

let store = createStore();
beforeEach(() => {
  store = createStore();
});

describe('isArrivalState', () => {
  it('lasts until the first question: the greeting and the opening of the conversation are not one', () => {
    expect(store.get(isArrivalState)).toBe(true);
    store.set(messagesState, [OPENING, GREETING]);
    expect(store.get(isArrivalState)).toBe(true);
    store.set(messagesState, [OPENING, GREETING, QUESTION]);
    expect(store.get(isArrivalState)).toBe(false);
  });

  it('waits for the server before it greets a visitor who comes back', () => {
    store.set(conversationIdState, 'conversation-1');
    expect(store.get(isArrivalState)).toBe(false);

    // they can try again: a title shown meanwhile would leave with their conversation
    store.set(connectionPhaseState, 'failed');
    expect(store.get(isArrivalState)).toBe(false);

    store.set(connectionPhaseState, 'joining');
    expect(store.get(isArrivalState)).toBe(true);
  });

  it('keeps the title over a greeting whose connection the server closes', () => {
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [OPENING, GREETING]);
    store.set(connectionPhaseState, 'failed');
    expect(store.get(isArrivalState)).toBe(true);
  });
});
