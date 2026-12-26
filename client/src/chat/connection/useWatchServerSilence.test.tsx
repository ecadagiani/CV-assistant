import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { messagesState } from 'src/store/messages';

import { storedLlmText } from '../../../test/helpers/textMessages';
import { giveUpOnAnswer } from './conversation';
import { useWatchServerSilence } from './useWatchServerSilence';

vi.mock('./conversation');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useWatchServerSilence', () => {
  it.each([
    [0, 7999],
    [1, 8000],
  ])('should end the wait %i times when the server has been silent for %i ms', (expected, ms) => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    renderHook(useWatchServerSilence, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });

    vi.advanceTimersByTime(ms);

    expect(giveUpOnAnswer).toHaveBeenCalledTimes(expected);
  });

  it.each([
    ['no answer is awaited', 'none', 'open'],
    ['the connection is lost', 'pending', 'lost'],
  ] as const)('should not count when %s', (_case, answer, phase) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);
    store.set(answerState, answer);
    renderHook(useWatchServerSilence, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });

    vi.advanceTimersByTime(8000);

    expect(giveUpOnAnswer).not.toHaveBeenCalled();
  });

  it('should count again from each new piece of a text', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    renderHook(useWatchServerSilence, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });
    vi.advanceTimersByTime(7999);

    act(() => {
      store.set(messagesState, [storedLlmText('a1', 'Alex')]);
    });
    vi.advanceTimersByTime(7999);

    expect(giveUpOnAnswer).not.toHaveBeenCalled();
  });

  it('should count again from the return of the connection', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');
    store.set(answerState, 'pending');
    renderHook(useWatchServerSilence, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });
    vi.advanceTimersByTime(60_000);

    act(() => {
      store.set(connectionPhaseState, 'open');
    });
    vi.advanceTimersByTime(7999);

    expect(giveUpOnAnswer).not.toHaveBeenCalled();
  });

  it('should tell the end of the wait that the server spoke meanwhile', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    renderHook(useWatchServerSilence, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });
    vi.advanceTimersByTime(8000);

    act(() => {
      store.set(messagesState, [storedLlmText('a1', 'Alex')]);
    });

    expect(vi.mocked(giveUpOnAnswer).mock.lastCall?.[1].aborted).toBe(true);
  });
});
