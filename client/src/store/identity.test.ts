import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { conversationIdState, userSecretState } from './identity';
import { isReadOnlyState } from './urlFlags';

describe('userSecretState', () => {
  it('should start with the secret saved by the last visit', () => {
    localStorage.setItem('userSecret', '"secret-1"');

    expect(createStore().get(userSecretState)).toBe('secret-1');
  });

  it.each(['null', '{"a":1}', 'not json'])('should start without a secret when the browser holds %j', (saved) => {
    localStorage.setItem('userSecret', saved);

    expect(createStore().get(userSecretState)).toBeNull();
  });

  it('should start with the secret of the link when the conversation is read-only', () => {
    localStorage.setItem('userSecret', '"secret-1"');
    window.history.replaceState(null, '', '/?incognito=true#userSecret=secret-2');

    expect(createStore().get(userSecretState)).toBe('secret-2');
  });

  it.each(['/?incognito=true', '/?incognito=true#userSecret='])(
    'should start with the saved secret and conversation when the read-only link holds no secret: %s',
    (link) => {
      localStorage.setItem('userSecret', '"secret-1"');
      localStorage.setItem('conversationId', '"conversation-1"');
      window.history.replaceState(null, '', link);
      const store = createStore();

      expect([store.get(userSecretState), store.get(conversationIdState)]).toStrictEqual([
        'secret-1',
        'conversation-1',
      ]);
    },
  );

  it.each(['/#userSecret=secret-2', '/?incognito=false#userSecret=secret-2', '/?userSecret=secret-2&userId=user-2'])(
    'should keep the saved secret when the visitor can write, whatever the link holds: %s',
    (link) => {
      localStorage.setItem('userSecret', '"secret-1"');
      window.history.replaceState(null, '', link);

      expect(createStore().get(userSecretState)).toBe('secret-1');
    },
  );

  it('should save each new secret', () => {
    createStore().set(userSecretState, 'secret-1');

    expect(localStorage.getItem('userSecret')).toBe('"secret-1"');
  });

  it('should save nothing when the conversation is read-only', () => {
    const store = createStore();
    store.set(isReadOnlyState, true);

    store.set(userSecretState, 'secret-1');

    expect(localStorage.getItem('userSecret')).toBeNull();
  });
});

describe('conversationIdState', () => {
  it('should start without the saved id when the secret comes from the link', () => {
    localStorage.setItem('conversationId', '"conversation-1"');
    window.history.replaceState(null, '', '/?incognito=true#userSecret=secret-2');

    expect(createStore().get(conversationIdState)).toBeNull();
  });

  it('should forget the saved id when a restart empties it', () => {
    localStorage.setItem('conversationId', '"conversation-1"');

    createStore().set(conversationIdState, null);

    expect(localStorage.getItem('conversationId')).toBeNull();
  });
});
