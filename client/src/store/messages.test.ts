import { type RecoilState, type RecoilValue, snapshot_UNSTABLE } from 'recoil';
import { describe, expect, it } from 'vitest';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.js';
import {
  addMessageStateSelector,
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

const messages = messagesState as unknown as RecoilState<Message[]>;
const addMessage = addMessageStateSelector as unknown as RecoilState<Message>;

function readWith<T>(selector: RecoilValue<T>, initialMessages: Message[]): T {
  return snapshot_UNSTABLE(({ set }) => {
    set(messages, initialMessages);
  })
    .getLoadable(selector)
    .getValue();
}

const bot = (id: string, content: unknown = 'hello'): Message => ({ content, id, type: RESPONSE_TYPE.TEXT_RESPONSE });
const user = (id: string, type: string = USER_MESSAGE_TYPE.DEFAULT): Message => ({
  content: { content: { text: 'hi' }, type },
  id,
  type: RESPONSE_TYPE.USER_MESSAGE,
});

describe('addMessageStateSelector', () => {
  it('appends a message with a new id', () => {
    const snapshot = snapshot_UNSTABLE(({ set }) => {
      set(messages, [bot('a')]);
      set(addMessage, bot('b'));
    });
    expect(snapshot.getLoadable(messages).getValue()).toStrictEqual([bot('a'), bot('b')]);
  });

  it('replaces the message with the same id in place', () => {
    const snapshot = snapshot_UNSTABLE(({ set }) => {
      set(messages, [bot('a'), bot('b'), bot('c')]);
      set(addMessage, bot('b', 'edited'));
    });
    expect(snapshot.getLoadable(messages).getValue()).toStrictEqual([bot('a'), bot('b', 'edited'), bot('c')]);
  });
});

describe('message selectors', () => {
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
