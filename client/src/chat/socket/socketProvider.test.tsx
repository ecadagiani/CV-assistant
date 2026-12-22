import { act, screen, waitFor } from '@testing-library/react';
import { useAtomValue } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { DISABLED_INPUT_TIMEOUT } from '../../constants/index.ts';
import apiClient from '../../services/api.ts';
import { isAnswerPendingState, isChatWaitingState } from '../../store/chat.ts';
import { connectionState } from '../../store/connection.ts';
import { useSocketContext } from './socketContext.ts';
import SocketProvider from './SocketProvider.tsx';

/** The start request, faked with the only field of the HTTP response that the client reads. */
const api = apiClient as unknown as {
  postStart: (params: unknown, cancelToken?: unknown) => Promise<{ data: unknown }>;
};

function ConnectionState() {
  const { isConnected } = useSocketContext();
  return <p>{isConnected ? 'connected' : 'disconnected'}</p>;
}

/** A reply button, as the controllers disable it. */
function Reply() {
  const isChatWaiting = useAtomValue(isChatWaitingState);
  return (
    <button disabled={isChatWaiting} type="button">
      Skills
    </button>
  );
}

async function renderProvider() {
  vi.spyOn(api, 'postStart').mockResolvedValue({
    data: { buttons: [], conversationId: 'conversation-1', input: null, responses: [], userId: 'user-1' },
  });
  const view = renderWithStore(
    <SocketProvider>
      <ConnectionState />
      <Reply />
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

  it('tells a connection that fails from one that has not come yet', async () => {
    await renderProvider();
    expect(getStoreValue(connectionState)).toBe('open');

    await act(() => fakeSocket.receive('connect_error', new Error('timeout')));

    expect(getStoreValue(connectionState)).toBe('lost');
  });

  it('frees the chat once the server has been silent for too long', async () => {
    await renderProvider();
    vi.useFakeTimers();
    try {
      setStoreValue(isAnswerPendingState, true);
      expect(screen.getByRole('button')).toHaveProperty('disabled', true);

      act(() => {
        vi.advanceTimersByTime(DISABLED_INPUT_TIMEOUT);
      });
      expect(screen.getByRole('button')).toHaveProperty('disabled', false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('disconnects and removes its listeners on unmount', async () => {
    const { unmount } = await renderProvider();

    unmount();

    expect(fakeSocket.connected).toBe(false);
    expect(
      ['connect', 'connect_error', 'disconnect', 'send_responses', 'send_stream'].map((event) =>
        fakeSocket.listenerCount(event),
      ),
    ).toStrictEqual([0, 0, 0, 0, 0]);
  });
});
