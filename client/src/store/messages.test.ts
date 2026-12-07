import type { Atom, WritableAtom } from 'jotai';

import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.js';
import {
  addMessageState,
  botMessageLengthState,
  isChatJustOpenedState,
  lastMessageState,
  messagesState,
  messageStateWithContent,
} from './messages.js';

interface Message {
  content?: unknown;
  id: string;
  type: string;
}

const messages = messagesState as unknown as WritableAtom<Message[], [Message[]], void>;
const addMessage = addMessageState as unknown as WritableAtom<null, [Message], void>;

function storeWith(initialMessages: Message[]) {
  const store = createStore();
  store.set(messages, initialMessages);
  return store;
}

function readWith<T>(derived: Atom<T>, initialMessages: Message[]): T {
  return storeWith(initialMessages).get(derived);
}

const bot = (id: string, content: unknown = 'hello'): Message => ({ content, id, type: RESPONSE_TYPE.TEXT_RESPONSE });
const user = (id: string, type: string = USER_MESSAGE_TYPE.DEFAULT): Message => ({
  content: { content: { text: 'hi' }, type },
  id,
  type: RESPONSE_TYPE.USER_MESSAGE,
});

describe('addMessageState', () => {
  it('appends a message with a new id', () => {
    const store = storeWith([bot('a')]);
    store.set(addMessage, bot('b'));
    expect(store.get(messages)).toStrictEqual([bot('a'), bot('b')]);
  });

  it('replaces the message with the same id in place', () => {
    const store = storeWith([bot('a'), bot('b'), bot('c')]);
    store.set(addMessage, bot('b', 'edited'));
    expect(store.get(messages)).toStrictEqual([bot('a'), bot('b', 'edited'), bot('c')]);
  });
});

describe('derived message atoms', () => {
  it('leaves out the messages without content', () => {
    const llmBeforeStream = bot('c', { isVerified: false, text: '' });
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
