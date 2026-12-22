import type { Atom } from 'jotai';

import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import type { ChatMessage } from './messages.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import {
  addMessageState as addMessage,
  botMessageLengthState,
  isChatJustOpenedState,
  lastMessageState,
  messagesState as messages,
  messageStateWithContent,
} from './messages.ts';

const DATE = new Date('2026-12-07T10:00:00.000Z');

function storeWith(initialMessages: ChatMessage[]) {
  const store = createStore();
  store.set(messages, initialMessages);
  return store;
}

function readWith<T>(derived: Atom<T>, initialMessages: ChatMessage[]): T {
  return storeWith(initialMessages).get(derived);
}

const bot = (id: string, content = 'hello'): ChatMessage => ({
  content,
  date: DATE,
  id,
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});
const llm = (id: string, text: string): ChatMessage => ({
  content: { isVerified: false, text },
  date: DATE,
  id,
  isOwn: false,
  type: RESPONSE_TYPE.LLM_RESPONSE,
});
const user = (id: string, type: 'DEFAULT' | 'INITIATE' = USER_MESSAGE_TYPE.DEFAULT): ChatMessage => ({
  content: type === USER_MESSAGE_TYPE.DEFAULT ? { content: { text: 'hi' }, type } : { type },
  date: DATE,
  id,
  isOwn: true,
  type: RESPONSE_TYPE.USER_MESSAGE,
});

describe('addMessageState', () => {
  it('appends a message with a new id', () => {
    const store = storeWith([bot('a')]);
    store.set(addMessage, bot('b'));
    expect(store.get(messages)).toStrictEqual([bot('a'), bot('b')]);
  });

  it('keeps the same list for a message equal to the one shown, so that nothing scrolls for it', () => {
    const store = storeWith([bot('a'), llm('b', 'Hello')]);
    const shown = store.get(messages);
    store.set(addMessage, { ...llm('b', 'Hello'), date: new Date(DATE) });
    expect(store.get(messages)).toBe(shown);
  });

  it('replaces the message with the same id in place', () => {
    const store = storeWith([bot('a'), bot('b'), bot('c')]);
    store.set(addMessage, bot('b', 'edited'));
    expect(store.get(messages)).toStrictEqual([bot('a'), bot('b', 'edited'), bot('c')]);
  });
});

describe('derived message atoms', () => {
  it('leaves out the messages without content', () => {
    const llmBeforeStream = llm('c', '');
    expect(readWith(messageStateWithContent, [bot('a'), bot('b', ''), llmBeforeStream])).toStrictEqual([
      bot('a'),
      llmBeforeStream,
    ]);
  });

  it('reads the last message', () => {
    expect(readWith(lastMessageState, [bot('a'), bot('b')])).toStrictEqual(bot('b'));
    expect(readWith(lastMessageState, [])).toBeUndefined();
  });

  it('counts the bot messages only', () => {
    expect(readWith(botMessageLengthState, [bot('a'), user('u'), bot('b')])).toBe(2);
  });
});

describe('isChatJustOpenedState', () => {
  it('is true while the visitor has sent nothing', () => {
    expect(readWith(isChatJustOpenedState, [])).toBe(true);
    expect(readWith(isChatJustOpenedState, [bot('a')])).toBe(true);
  });

  it('is true when the last message opens a new conversation', () => {
    expect(readWith(isChatJustOpenedState, [user('u'), bot('a'), user('init', USER_MESSAGE_TYPE.INITIATE)])).toBe(true);
  });

  it('is false once the visitor has sent a message', () => {
    expect(readWith(isChatJustOpenedState, [bot('a'), user('u'), bot('b')])).toBe(false);
  });
});
