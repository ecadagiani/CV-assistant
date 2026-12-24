/** A conversation whose silences are watched, as the page does it, on fake timers: a test file mocks src/services/api.ts. */
import { act, renderHook } from '@testing-library/react';
import { Provider } from 'jotai';
import { vi } from 'vitest';

import { leaveConversation } from '../../src/chat/connection/conversation';
import { useWatchServerSilence } from '../../src/chat/connection/useWatchServerSilence';
import { openGreetedConversation } from './openedConversation';
import { getStore, resetStore } from './store';

/** For beforeEach: the visitor has been greeted. */
export async function openWatchedConversation(): Promise<void> {
  vi.useFakeTimers();
  resetStore();
  renderHook(
    () => {
      useWatchServerSilence();
    },
    { wrapper: ({ children }) => <Provider store={getStore()}>{children}</Provider> },
  );
  await openGreetedConversation(getStore());
}

/** For afterEach. */
export function leaveWatchedConversation(): void {
  leaveConversation();
  vi.useRealTimers();
}

/** Lets this time pass, and what was due meanwhile happen. */
export const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
