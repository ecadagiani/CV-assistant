/**
 * A fresh Jotai store for each test, as the app gets one from its <Provider>. The socket handlers take the store
 * as argument: pass them getStore(). The JavaScript atoms are typed from their default value, hence the casts.
 */
import type { RenderResult } from '@testing-library/react';
import type { Store, WritableAtom } from 'jotai';
import type { ReactNode } from 'react';

import { act, render } from '@testing-library/react';
import { createStore, Provider } from 'jotai';

import SocketContext, { contextDefaultValue } from '../../src/controllers/Socket/socketContext.js';

interface RenderOptions {
  /** Whether the socket counts as connected, for the components that send messages. */
  isConnected?: boolean;
}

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

/** Renders children in a fresh store and a socket context. */
export function renderWithStore(children: ReactNode = null, { isConnected = true }: RenderOptions = {}): RenderResult {
  return render(
    <Provider store={resetStore()}>
      <SocketContext.Provider value={{ ...contextDefaultValue, isConnected }}>{children}</SocketContext.Provider>
    </Provider>,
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
