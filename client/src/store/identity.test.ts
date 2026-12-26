import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { chooseIds, conversationIdState, userIdState } from './identity';
import { isReadOnlyState } from './urlFlags';

const SAVED = { conversationId: '"saved-conversation"', userId: '"saved-user"' };

describe('chooseIds', () => {
  it.each([
    ['?userId="user-1"&conversationId="conversation-1"', { conversationId: 'conversation-1', userId: 'user-1' }],
    ['?userId=user-1&conversationId=conversation-1', { conversationId: 'conversation-1', userId: 'user-1' }],
    ['?userId=123', { conversationId: null, userId: '123' }],
    ['?conversationId="conversation-1"', { conversationId: 'conversation-1', userId: null }],
  ])('should take both ids from the link when it is %s', (search, expected) => {
    expect(chooseIds(search, SAVED)).toStrictEqual(expected);
  });

  it.each(['', '?incognito=true', '?userId=', '?userId=null', '?userId={"a":1}'])(
    'should take the saved ids when the link holds none: %j',
    (search) => {
      expect(chooseIds(search, SAVED)).toStrictEqual({ conversationId: 'saved-conversation', userId: 'saved-user' });
    },
  );

  it.each([null, 'null', '{"a":1}', 'not json'])('should have no id when the browser holds %j', (saved) => {
    expect(chooseIds('', { conversationId: saved, userId: saved })).toStrictEqual({
      conversationId: null,
      userId: null,
    });
  });
});

describe('userIdState', () => {
  it('should start with the id saved by the last visit', () => {
    localStorage.setItem('userId', '"user-1"');

    expect(createStore().get(userIdState)).toBe('user-1');
  });

  it('should start with the id of the link', () => {
    window.history.replaceState(null, '', '/?userId="user-2"');

    expect(createStore().get(userIdState)).toBe('user-2');
  });

  it('should save each new id', () => {
    createStore().set(userIdState, 'user-1');

    expect(localStorage.getItem('userId')).toBe('"user-1"');
  });

  it('should save nothing when the conversation is read-only', () => {
    const store = createStore();
    store.set(isReadOnlyState, true);

    store.set(userIdState, 'user-1');

    expect(localStorage.getItem('userId')).toBeNull();
  });
});

describe('conversationIdState', () => {
  it('should forget the saved id when a restart empties it', () => {
    localStorage.setItem('conversationId', '"conversation-1"');

    createStore().set(conversationIdState, null);

    expect(localStorage.getItem('conversationId')).toBeNull();
  });
});
