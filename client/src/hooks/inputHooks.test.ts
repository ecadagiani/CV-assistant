import { act, renderHook } from '@testing-library/react';
import { RecoilRoot, useSetRecoilState } from 'recoil';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DISABLED_INPUT_TIMEOUT } from '../constants/index.js';
import { isInputDisabledState } from '../store/chat.js';
import { useResponseWaitingWithTimeout } from './inputHooks.js';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderWaiting() {
  return renderHook(
    () => ({ setInputDisabled: useSetRecoilState(isInputDisabledState), waiting: useResponseWaitingWithTimeout() }),
    { wrapper: RecoilRoot },
  );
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

    act(() => {
      vi.advanceTimersByTime(DISABLED_INPUT_TIMEOUT - 1);
    });
    expect(result.current.waiting).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.waiting).toBe(false);
  });
});
