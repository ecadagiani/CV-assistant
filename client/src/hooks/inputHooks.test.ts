import { act, renderHook } from '@testing-library/react';
import { Provider, useSetAtom } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DISABLED_INPUT_TIMEOUT } from '../constants/index.ts';
import { isInputDisabledState } from '../store/chat.ts';
import { useChatInputFocus, useCreateContextChatInputFocus, useResponseWaitingWithTimeout } from './inputHooks.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderWaiting() {
  return renderHook(
    () => ({ setInputDisabled: useSetAtom(isInputDisabledState), waiting: useResponseWaitingWithTimeout() }),
    { wrapper: Provider },
  );
}

/** Checks that the hook still waits 1 ms before the timeout, and stops waiting at the timeout. */
function expectTimeout(result: ReturnType<typeof renderWaiting>['result']) {
  act(() => {
    vi.advanceTimersByTime(DISABLED_INPUT_TIMEOUT - 1);
  });
  expect(result.current.waiting).toBe(true);

  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(result.current.waiting).toBe(false);
}

describe('useResponseWaitingWithTimeout', () => {
  it('follows the input state until the reply comes', () => {
    const { result } = renderWaiting();
    expect(result.current.waiting).toBe(true); // the input starts disabled, waiting for the welcome message

    act(() => {
      result.current.setInputDisabled(false);
    });
    expect(result.current.waiting).toBe(false);
  });

  it(`stops waiting after ${String(DISABLED_INPUT_TIMEOUT)} ms without a reply`, () => {
    const { result } = renderWaiting();
    expect(result.current.waiting).toBe(true);
    expectTimeout(result);
  });

  it('waits again, with a new timeout, for the next reply', () => {
    const { result } = renderWaiting();
    expectTimeout(result);

    act(() => {
      result.current.setInputDisabled(false); // the reply comes
    });
    act(() => {
      result.current.setInputDisabled(true); // the visitor sends another message
    });
    expect(result.current.waiting).toBe(true);
    expectTimeout(result);
  });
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
