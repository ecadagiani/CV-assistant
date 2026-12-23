/**
 * A fresh Jotai store for each test, as the app gets one from its <Provider>. The socket handlers take the store
 * as argument: pass them getStore(). The JavaScript atoms are typed from their default value, hence the casts.
 */
import type { RenderResult } from '@testing-library/react';
import type { Store, WritableAtom } from 'jotai';
import type { ReactNode } from 'react';

import { act, render } from '@testing-library/react';
import { createStore, Provider } from 'jotai';

import { ChatInputFocusContext } from '../../src/chat/inputFocus.ts';
import { reportCaughtError } from '../../src/services/reportCaughtError.ts';
import { connectionPhaseState } from '../../src/store/connection.ts';

type RenderOptions = {
  /** Whether the conversation is open, for the components that send messages; false once its connection is lost. */
  isConnected?: boolean;
};

let store = createStore();

/** Replaces the store of the test with an empty one, for code that runs outside React. */
export function resetStore(): Store {
  store = createStore();
  return store;
}

/** The store of the current test. */
export function getStore(): Store {
  return store;
}

/** The focus of the chat input: no input registers in these tests, so nothing to focus and no shake. */
const chatInputFocus = {
  focusChatInput: () => undefined,
  formShake: false,
  registerFocusCallback: () => undefined,
};

/** Renders children in a fresh store, where the conversation is open, and a chat input focus context. */
export function renderWithStore(children: ReactNode = null, { isConnected = true }: RenderOptions = {}): RenderResult {
  resetStore();
  store.set(connectionPhaseState, isConnected ? 'open' : 'lost');
  return render(
    <Provider store={store}>
      <ChatInputFocusContext value={chatInputFocus}>{children}</ChatInputFocusContext>
    </Provider>,
    { onCaughtError: reportCaughtError }, // as main.tsx
  );
}

/** Reads an atom of the store of the current test. */
export function getStoreValue(state: unknown): unknown {
  return store.get(state as WritableAtom<unknown, [unknown], void>);
}

/** Writes an atom of the store of the current test, inside act for the rendered components. */
export function setStoreValue(state: unknown, value: unknown): void {
  act(() => {
    store.set(state as WritableAtom<unknown, [unknown], void>, value);
  });
}
