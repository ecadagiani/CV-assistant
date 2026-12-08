import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useChatInputFocus, useCreateContextChatInputFocus } from './inputFocus.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useChatInputFocus', () => {
  it('refuses to run outside the chat input focus context', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => renderHook(() => useChatInputFocus())).toThrow(
      'useChatInputFocusContext must be used within ChatInputFocusContext',
    );
  });
});

describe('useCreateContextChatInputFocus', () => {
  it('focuses the registered input, and shakes the form for 1 s', () => {
    const focus = vi.fn();
    const { result } = renderHook(() => useCreateContextChatInputFocus());
    result.current.registerFocusCallback(focus);

    act(() => {
      result.current.focusChatInput();
    });
    expect(focus).toHaveBeenCalledOnce();
    expect(result.current.formShake).toBe(true);

    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(result.current.formShake).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.formShake).toBe(false);
  });

  it('neither focuses nor shakes before an input registers', () => {
    const { result } = renderHook(() => useCreateContextChatInputFocus());

    act(() => {
      result.current.focusChatInput();
    });

    expect(result.current.formShake).toBe(false);
  });
});
