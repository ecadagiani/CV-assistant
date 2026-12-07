/**
 * Mounts an empty Recoil store, so that the code reading and writing it through recoil-nexus
 * (the socket handlers) runs as in the app. Read the store with getRecoil.
 */
import type { ReactNode } from 'react';

import { act, render, type RenderResult } from '@testing-library/react';
import { RecoilRoot, type RecoilState } from 'recoil';
import RecoilNexus, { setRecoil } from 'recoil-nexus';

import SocketContext, { contextDefaultValue } from '../../src/controllers/Socket/socketContext.js';

interface RenderOptions {
  /** Whether the socket counts as connected, for the components that send messages. */
  isConnected?: boolean;
}

export function renderWithStore(children: ReactNode = null, { isConnected = true }: RenderOptions = {}): RenderResult {
  return render(
    <RecoilRoot>
      <RecoilNexus />
      <SocketContext.Provider value={{ ...contextDefaultValue, isConnected }}>{children}</SocketContext.Provider>
    </RecoilRoot>,
  );
}

/** Writes the store from a test. The JavaScript atoms are typed from their default value, hence the cast. */
export function setStoreValue(state: unknown, value: unknown): void {
  act(() => {
    setRecoil(state as RecoilState<unknown>, value);
  });
}
