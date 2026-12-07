import type { Atom, WritableAtom } from 'jotai';
import type { RESET } from 'jotai/utils';

import { act, renderHook } from '@testing-library/react';
import { Provider, useAtom, useAtomValue } from 'jotai';
import { useResetAtom } from 'jotai/utils';
import { describe, expect, it, vi } from 'vitest';

import { conversationIdState, incognitoState, showAllConversationsState, userIdState } from './chat.js';

type ChatIdAtom = WritableAtom<null | string, [null | string | typeof RESET], void>;
const userId = userIdState as unknown as ChatIdAtom;
const conversationId = conversationIdState as unknown as ChatIdAtom;
const incognito = incognitoState as unknown as Atom<boolean>;
const showAllConversations = showAllConversationsState as unknown as Atom<boolean>;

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
});

describe('query string flags', () => {
  it('read allConversations and incognito as JSON', () => {
    visit('?allConversations=true&incognito=false');
    const { result } = renderHook(() => [useAtomValue(showAllConversations), useAtomValue(incognito)], {
      wrapper: Provider,
    });
    expect(result.current).toStrictEqual([true, false]);
  });

  // characterization: readQueryStringFlag parses the raw value without a try (docs/bugs/known-bugs.md)
  it('throw on a value that is not JSON, which breaks the whole app', () => {
    visit('?incognito=yes');
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the uncaught error
    expect(() => renderHook(() => useAtomValue(incognito), { wrapper: Provider })).toThrow(SyntaxError);
  });
});
