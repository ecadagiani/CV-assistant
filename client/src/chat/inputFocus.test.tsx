import { renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { isReadOnlyState } from 'src/store/urlFlags';

import { ChatInputFocusContext, useChatInputFocus, useFocusAfterPress, useInputFocusOwner } from './inputFocus';
import { ChatScrollContext } from './scroll/chatScrollContext';

vi.mock('src/hooks/useMediaQuery');

describe('useInputFocusOwner', () => {
  it('should focus the form that registered last when the page asks for the input', () => {
    const { result } = renderHook(() => useInputFocusOwner());
    const focusQuestion = vi.fn();
    const focusContact = vi.fn();
    result.current.registerFocusCallback(focusQuestion);
    result.current.registerFocusCallback(focusContact);

    result.current.focusChatInput();

    expect(focusContact).toHaveBeenCalledOnce();
    expect(focusQuestion).not.toHaveBeenCalled();
  });

  it('should do nothing when no form is on the page yet', () => {
    const { result } = renderHook(() => useInputFocusOwner());

    expect(result.current.focusChatInput).not.toThrow();
  });
});

describe('useChatInputFocus', () => {
  it('should refuse to run when there is no page around', () => {
    vi.spyOn(console, 'error').mockReturnValue(undefined); // React logs the error that it throws again

    expect(() => renderHook(() => useChatInputFocus())).toThrow(
      'The focus of the chat input must be used within ChatInputFocusContext',
    );
  });
});

describe('useFocusAfterPress', () => {
  it.each([
    { focused: 'focusChatInput', hasMouse: true, isReadOnly: false, visitor: 'has a mouse' },
    { focused: 'focusCurrentExchange', hasMouse: false, isReadOnly: false, visitor: 'has a touch screen' },
    { focused: 'focusCurrentExchange', hasMouse: true, isReadOnly: true, visitor: 'can only read the conversation' },
  ] as const)('should call $focused when the visitor $visitor', ({ focused, hasMouse, isReadOnly }) => {
    const store = createStore();
    store.set(isReadOnlyState, isReadOnly);
    vi.mocked(useMediaQuery).mockReturnValue(hasMouse);
    const focus = { focusChatInput: vi.fn(), focusCurrentExchange: vi.fn() };
    const { result } = renderHook(() => useFocusAfterPress(), {
      wrapper: ({ children }) => (
        <Provider store={store}>
          <ChatScrollContext value={{ ...focus, showCurrentExchange: vi.fn() }}>
            <ChatInputFocusContext value={{ ...focus, registerFocusCallback: vi.fn() }}>
              {children}
            </ChatInputFocusContext>
          </ChatScrollContext>
        </Provider>
      ),
    });

    result.current(vi.fn());

    expect(focus[focused]).toHaveBeenCalledOnce();
  });
});
