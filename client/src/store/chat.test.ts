import { act, renderHook } from '@testing-library/react';
import { Provider, useAtom, useAtomValue } from 'jotai';
import { useResetAtom } from 'jotai/utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  conversationIdState as conversationId,
  incognitoState as incognito,
  showAllConversationsState as showAllConversations,
  userIdState as userId,
} from './chat.ts';

function visit(search: string): void {
  window.history.replaceState(null, '', `/${search}`);
}

function renderUserId() {
  return renderHook(
    () => ({
      incognito: useAtomValue(incognito),
      reset: useResetAtom(userId),
      state: useAtom(userId),
    }),
    { wrapper: Provider },
  );
}

// before the setup of the tests clears the storage
afterEach(() => {
  vi.restoreAllMocks();
});

describe('userIdState and conversationIdState', () => {
  it('start from the ids saved by a previous visit', () => {
    localStorage.setItem('userId', JSON.stringify('saved-user'));
    localStorage.setItem('conversationId', JSON.stringify('saved-conversation'));

    const { result } = renderHook(() => [useAtomValue(userId), useAtomValue(conversationId)], {
      wrapper: Provider,
    });

    expect(result.current).toStrictEqual(['saved-user', 'saved-conversation']);
  });

  it('ignore a saved value that is not JSON', () => {
    localStorage.setItem('userId', 'not json');
    const { result } = renderUserId();
    expect(result.current.state[0]).toBeNull();
  });

  it('take the ids of the query string over the saved ones, and save them', () => {
    localStorage.setItem('userId', JSON.stringify('saved-user'));
    visit('?userId="shared-user"');

    const { result } = renderUserId();

    expect(result.current.state[0]).toBe('shared-user');
    expect(localStorage.getItem('userId')).toBe('"shared-user"');
  });

  it('forget the saved user when the query string names only a conversation', () => {
    localStorage.setItem('userId', JSON.stringify('saved-user'));
    visit('?conversationId="shared-conversation"');

    const { result } = renderUserId();

    expect(result.current.state[0]).toBeNull();
    expect(localStorage.getItem('userId')).toBeNull();
  });

  it('save every new value, and save null on reset', () => {
    const { result } = renderUserId();

    act(() => {
      result.current.state[1]('new-user');
    });
    expect(localStorage.getItem('userId')).toBe('"new-user"');

    act(() => {
      result.current.reset();
    });
    // characterization: reset stores "null" instead of removing the key (docs/bugs/known-bugs.md)
    expect(localStorage.getItem('userId')).toBe('null');
  });

  it('save the ids of the query string when incognito is false', () => {
    visit('?incognito=false&userId="shared-user"');

    const { result } = renderUserId();

    expect(result.current.incognito).toBe(false);
    expect(localStorage.getItem('userId')).toBe('"shared-user"');
  });

  it('save nothing when the incognito flag has a value it does not know', () => {
    localStorage.setItem('userId', JSON.stringify('saved-user'));
    visit('?incognito=yes&userId="shared-user"');

    const { result } = renderUserId();

    expect(result.current.incognito).toBe(true);
    expect(localStorage.getItem('userId')).toBe('"saved-user"');
  });

  it('save nothing in incognito mode', () => {
    localStorage.setItem('userId', JSON.stringify('saved-user'));
    visit('?incognito=true&userId="shared-user"');

    const { result } = renderUserId();
    expect(result.current.incognito).toBe(true);
    expect(result.current.state[0]).toBe('shared-user');
    expect(localStorage.getItem('userId')).toBe('"saved-user"');

    act(() => {
      result.current.state[1]('new-user');
    });
    expect(localStorage.getItem('userId')).toBe('"saved-user"');
  });

  it('live in memory when the browser blocks the storage, from the query string then from each new value', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    });
    expect(renderUserId().result.current.state[0]).toBeNull();

    visit('?userId="shared-user"');
    const { result } = renderUserId();
    expect(result.current.state[0]).toBe('shared-user');

    act(() => {
      result.current.state[1]('new-user');
    });
    expect(result.current.state[0]).toBe('new-user');
  });
});

describe('query string flags', () => {
  it('read allConversations and incognito', () => {
    visit('?allConversations=true&incognito=false');
    const { result } = renderHook(() => [useAtomValue(showAllConversations), useAtomValue(incognito)], {
      wrapper: Provider,
    });
    expect(result.current).toStrictEqual([true, false]);
  });

  it.each([
    ['', false],
    ['?incognito=', false],
    ['?incognito=%20', false],
    ['?incognito=false', false],
    ['?incognito=False', false],
    ['?incognito=0', false],
    ['?incognito=null', false],
    ['?incognito=no', false],
    ['?incognito=off', false],
    ['?incognito=true', true],
    ['?incognito=TRUE', true],
    ['?incognito=1', true],
    ['?incognito=yes', true],
    ['?incognito=on', true],
    ['?incognito=banana', true],
  ])('read %j as %s, without throwing', (search, expected) => {
    visit(search);
    const { result } = renderHook(() => useAtomValue(incognito), { wrapper: Provider });
    expect(result.current).toBe(expected);
  });

  it('read allConversations=on as true', () => {
    visit('?allConversations=on');
    const { result } = renderHook(() => useAtomValue(showAllConversations), { wrapper: Provider });
    expect(result.current).toBe(true);
  });
});
