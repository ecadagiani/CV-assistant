import { act, renderHook } from '@testing-library/react';
import { Provider, useAtomValue, useSetAtom } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DISABLED_INPUT_TIMEOUT, RESPONSE_TYPE } from '../constants/index.ts';
import { isAnswerPendingState, isAwaitingAnswerState, isChatLoaderVisibleState } from '../store/chat.ts';
import { addMessageState } from '../store/messages.ts';
import { useWatchServerSilence } from './answerSilence.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderWaiting() {
  return renderHook(
    () => {
      useWatchServerSilence();
      return {
        addMessage: useSetAtom(addMessageState),
        loader: useAtomValue(isChatLoaderVisibleState),
        setAnswerPending: useSetAtom(isAnswerPendingState),
        waiting: useAtomValue(isAwaitingAnswerState),
      };
    },
    { wrapper: Provider },
  );
}

/** Checks that the chat still waits 1 ms before the timeout, and stops waiting at the timeout. */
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

describe('useWatchServerSilence', () => {
  it('waits until the reply comes', () => {
    const { result } = renderWaiting();
    expect(result.current.waiting).toBe(true); // the chat opens waiting for the welcome message

    act(() => {
      result.current.setAnswerPending(false);
    });
    expect(result.current.waiting).toBe(false);
  });

  it(`stops waiting after ${String(DISABLED_INPUT_TIMEOUT)} ms without a reply`, () => {
    const { result } = renderWaiting();
    expect(result.current).toMatchObject({ loader: true, waiting: true });
    expectTimeout(result);
    expect(result.current.loader).toBe(false);
  });

  it('waits again, with a new timeout, at each new text of a streamed answer', () => {
    const { result } = renderWaiting();
    const receiveText = (text: string) => {
      act(() => {
        result.current.addMessage({
          content: { isVerified: false, text },
          date: new Date(),
          id: 'streamed',
          isOwn: false,
          type: RESPONSE_TYPE.LLM_RESPONSE,
        });
      });
    };
    act(() => {
      vi.advanceTimersByTime(DISABLED_INPUT_TIMEOUT - 1);
    });

    receiveText('Alex');
    expectTimeout(result);

    receiveText('Alex goes hiking'); // the server was only slow
    expect(result.current.waiting).toBe(true);
    expectTimeout(result);
  });

  it('waits again, with a new timeout, for the next reply', () => {
    const { result } = renderWaiting();
    expectTimeout(result);

    act(() => {
      result.current.setAnswerPending(false); // the reply comes
    });
    act(() => {
      result.current.setAnswerPending(true); // the visitor sends another message
    });
    expect(result.current.waiting).toBe(true);
    expectTimeout(result);
  });
});
