import { act, screen, waitFor } from '@testing-library/react';
import { useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { renderWithStore } from '../../../test/helpers/store.tsx';
import apiClient from '../../services/api.ts';
import SocketProvider from './index.jsx';
import SocketContext from './socketContext.ts';

/** The start request, faked with the only field of the HTTP response that the client reads. */
const api = apiClient as unknown as {
  postStart: (params: unknown, cancelToken?: unknown) => Promise<{ data: unknown }>;
};

function ConnectionState() {
  const { isConnected } = useContext(SocketContext);
  return <p>{isConnected ? 'connected' : 'disconnected'}</p>;
}

async function renderProvider() {
  vi.spyOn(api, 'postStart').mockResolvedValue({
    data: { buttons: [], conversationId: 'conversation-1', input: null, responses: [], userId: 'user-1' },
  });
  const view = renderWithStore(
    <SocketProvider>
      <ConnectionState />
    </SocketProvider>,
  );
  await waitFor(() => {
    expect(fakeSocket.listenerCount('ready')).toBe(1);
  });
  return view;
}

describe('SocketProvider', () => {
  it('connects with the ids of the start request, then initializes the conversation once the server is ready', async () => {
    await renderProvider();

    expect(fakeSocket.auth).toStrictEqual({ conversationId: 'conversation-1', userId: 'user-1' });
    expect(screen.getByText('connected')).toBeDefined();
    expect(fakeSocket.emitted).toStrictEqual([]);

    await act(() => fakeSocket.receive('ready'));

    expect(fakeSocket.emittedPayloads('send_init')).toStrictEqual([
      { conversationId: 'conversation-1', incognitoMode: false, language: 'en', userId: 'user-1' },
    ]);
  });

  it('shows the disconnection to its children', async () => {
    await renderProvider();

    act(() => {
      fakeSocket.disconnect();
    });

    expect(screen.getByText('disconnected')).toBeDefined();
  });

  // characterization: the cleanup forgets send_stream (docs/bugs/known-bugs.md)
  it('disconnects and removes its listeners on unmount, except send_stream', async () => {
    const { unmount } = await renderProvider();

    unmount();

    expect(fakeSocket.connected).toBe(false);
    expect(['connect', 'disconnect', 'send_responses'].map((event) => fakeSocket.listenerCount(event))).toStrictEqual([
      0, 0, 0,
    ]);
    expect(fakeSocket.listenerCount('send_stream')).toBe(1);
  });
});
