import type { ReactNode } from 'react';

import { renderHook } from '@testing-library/react';
import { Provider } from 'jotai';
import { createElement, useEffect, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isReadOnlyState } from 'src/store/urlFlags';
import { MEDIA } from 'src/styles/breakpoints';

import { matchQueries } from '../../test/helpers/matchMedia';
import { getStore, resetStore, setStoreValue } from '../../test/helpers/store';
import { ChatInputFocusContext, useChatInputFocus, useFocusAfterPress, useInputFocusOwner } from './inputFocus';
import { ChatScrollContext } from './scroll/scroll';

describe('useChatInputFocus', () => {
  it('refuses to run outside the chat input focus context', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => renderHook(() => useChatInputFocus())).toThrow(
      'useChatInputFocusContext must be used within ChatInputFocusContext',
    );
  });
});

describe('useInputFocusOwner', () => {
  it('focuses the last form that registered, and nothing before the first one', () => {
    const { result } = renderHook(() => useInputFocusOwner());
    expect(() => {
      result.current.focusChatInput();
    }).not.toThrow();

    const [focusQuestion, focusContact] = [vi.fn(), vi.fn()];
    result.current.registerFocusCallback(focusQuestion);
    result.current.registerFocusCallback(focusContact);
    result.current.focusChatInput();

    expect(focusQuestion).not.toHaveBeenCalled();
    expect(focusContact).toHaveBeenCalledOnce();
  });
});

describe('useFocusAfterPress', () => {
  /** What the press and the focus did, in order. */
  const steps: string[] = [];
  const step = (name: string) => () => {
    steps.push(name);
  };
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      Provider,
      { store: getStore() },
      createElement(
        ChatScrollContext,
        { value: { focusCurrentExchange: step('focus the last exchange'), showCurrentExchange: step('scroll') } },
        createElement(
          ChatInputFocusContext,
          { value: { focusChatInput: step('focus the input'), registerFocusCallback: vi.fn() } },
          children,
        ),
      ),
    );

  beforeEach(() => {
    steps.length = 0;
    resetStore();
  });

  it.each([
    ['the input with a mouse', [MEDIA.fine], false, 'focus the input'],
    ['the last exchange on a touch screen, not to open the keyboard', [], false, 'focus the last exchange'],
    ['the last exchange of a conversation that is only read', [MEDIA.fine], true, 'focus the last exchange'],
  ])('gives the focus to %s, once the page shows what the press does', (_case, queries, isReadOnly, focus) => {
    matchQueries(...queries);
    setStoreValue(isReadOnlyState, isReadOnly);
    const { result } = renderHook(
      () => {
        const [isSent, setIsSent] = useState(false);
        useEffect(() => {
          if (isSent) steps.push('show the question');
        }, [isSent]);
        return { focusAfterPress: useFocusAfterPress(), setIsSent };
      },
      { wrapper },
    );

    result.current.focusAfterPress(() => {
      result.current.setIsSent(true);
    });

    expect(steps).toStrictEqual(['show the question', focus]);
  });
});
