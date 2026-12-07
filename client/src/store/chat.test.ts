import { act, renderHook } from '@testing-library/react';
import { RecoilRoot, type RecoilState, useRecoilState, useRecoilValue, useResetRecoilState } from 'recoil';
import { describe, expect, it, vi } from 'vitest';

import { conversationIdState, incognitoState, showAllConversationsState, userIdState } from './chat.js';

const userId = userIdState as unknown as RecoilState<null | string>;
const conversationId = conversationIdState as unknown as RecoilState<null | string>;

function visit(search: string): void {
  window.history.replaceState(null, '', `/${search}`);
}

function renderUserId() {
  return renderHook(
    () => ({
      incognito: useRecoilValue(incognitoState),
      reset: useResetRecoilState(userId),
      state: useRecoilState(userId),
    }),
    { wrapper: RecoilRoot },
  );
}

// incognito is read asynchronously by the onSet effect
const flush = () => act(() => Promise.resolve());

describe('userIdState and conversationIdState', () => {
  it('start from the ids saved by a previous visit', () => {
    localStorage.setItem('userId', JSON.stringify('saved-user'));
    localStorage.setItem('conversationId', JSON.stringify('saved-conversation'));

    const { result } = renderHook(() => [useRecoilValue(userId), useRecoilValue(conversationId)], {
      wrapper: RecoilRoot,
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

  it('save every new value, and save null on reset', async () => {
    const { result } = renderUserId();

    act(() => {
      result.current.state[1]('new-user');
    });
    await flush();
    expect(localStorage.getItem('userId')).toBe('"new-user"');

    act(() => {
      result.current.reset();
    });
    await flush();
    // onSet gets the default value, never a DefaultValue: the removeItem branch is dead, and null reads back as null
    expect(localStorage.getItem('userId')).toBe('null');
  });

  it('save nothing in incognito mode', async () => {
    localStorage.setItem('userId', JSON.stringify('saved-user'));
    visit('?incognito=true&userId="shared-user"');

    const { result } = renderUserId();
    expect(result.current.incognito).toBe(true);
    expect(result.current.state[0]).toBe('shared-user');
    expect(localStorage.getItem('userId')).toBe('"saved-user"');

    act(() => {
      result.current.state[1]('new-user');
    });
    await flush();
    expect(localStorage.getItem('userId')).toBe('"saved-user"');
  });
});

describe('query string flags', () => {
  it('read allConversations and incognito as JSON', () => {
    visit('?allConversations=true&incognito=false');
    const { result } = renderHook(() => [useRecoilValue(showAllConversationsState), useRecoilValue(incognitoState)], {
      wrapper: RecoilRoot,
    });
    expect(result.current).toStrictEqual([true, false]);
  });

  // characterization: queryStringInitEffect parses the raw value without a try (docs/bugs/known-bugs.md)
  it('throw on a value that is not JSON, which breaks the whole app', () => {
    visit('?incognito=yes');
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the uncaught error
    expect(() => renderHook(() => useRecoilValue(incognitoState), { wrapper: RecoilRoot })).toThrow(SyntaxError);
  });
});
