import type { Atom } from 'jotai';

import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import type { ChatMessage } from './messages.ts';

import { RESPONSE_TYPE, UNREADABLE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import {
  addMessageState as addMessage,
  lastMessageState,
  messagesState as messages,
  setQuestionLanguageState as setQuestionLanguage,
  shownMessagesState,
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

describe('setQuestionLanguageState', () => {
  const question = (id: string, language: string, isPast?: boolean): ChatMessage => ({
    content: { content: { text: 'Bonjour' }, language, type: USER_MESSAGE_TYPE.DEFAULT },
    date: DATE,
    id,
    isOwn: true,
    isPast,
    type: RESPONSE_TYPE.USER_MESSAGE,
  });

  it('corrects the language of the last question alone', () => {
    const store = storeWith([question('q1', 'en'), bot('a'), question('q2', 'en'), bot('b')]);
    store.set(setQuestionLanguage, 'fr');
    expect(store.get(messages)).toStrictEqual([question('q1', 'en'), bot('a'), question('q2', 'fr'), bot('b')]);
  });

  it.each([
    ['a question that has it already', question('q1', 'fr')],
    // the server gives the language of the conversation at each visit
    ['a question of the history', question('q1', 'en', true)],
    ['a greeting', bot('a')],
  ])('leaves %s as it is, so that nothing scrolls for it', (_case, message) => {
    const store = storeWith([message]);
    const shown = store.get(messages);
    store.set(setQuestionLanguage, 'fr');
    expect(store.get(messages)).toBe(shown);
  });
});

describe('derived message atoms', () => {
  it('leaves out the messages without content, but not one that the client cannot read', () => {
    const restart: ChatMessage = { date: DATE, id: 'r', isOwn: false, type: RESPONSE_TYPE.RESTART };
    const unreadable: ChatMessage = { date: DATE, id: 'u', isOwn: false, type: UNREADABLE };
    const llmBeforeStream = llm('c', '');
    expect(readWith(shownMessagesState, [bot('a'), bot('b', ''), restart, unreadable, llmBeforeStream])).toStrictEqual([
      bot('a'),
      unreadable,
      llmBeforeStream,
    ]);
  });

  it('reads the last message', () => {
    expect(readWith(lastMessageState, [bot('a'), bot('b')])).toStrictEqual(bot('b'));
    expect(readWith(lastMessageState, [])).toBeUndefined();
  });
});
