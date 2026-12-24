import { act, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, it, vi } from 'vitest';

import { SERVER_SILENCE_DELAY } from 'src/constants';
import { isSendingBlockedState } from 'src/store/answer';
import { connectionState } from 'src/store/connection';

import { fakeSocket } from '../../../test/helpers/fakeSocket';
import { ask, beReady, greet, serveConversation } from '../../../test/helpers/openedConversation';
import { getStoreValue, renderWithStore } from '../../../test/helpers/store';
import ChatConnection from './ChatConnection';

vi.mock('src/services/api');

const renderConnection = async () => {
  serveConversation('conversation-1');
  const view = renderWithStore(
    <StrictMode>
      <ChatConnection>
        <p>The page</p>
      </ChatConnection>
    </StrictMode>,
  );
  await act(() => Promise.resolve());
  return view;
};

it('opens one conversation while the page shows, and leaves it with the page', async () => {
  // StrictMode mounts the page twice: the first conversation is left for the second one
  const { unmount } = await renderConnection();
  expect(screen.getByText('The page')).toBeDefined();
  expect(fakeSocket.listenerCount('send_responses')).toBe(1);

  await beReady();
  await greet();
  expect(getStoreValue(connectionState)).toBe('open');

  unmount();
  expect(fakeSocket.connected).toBe(false);
  expect(fakeSocket.listenerCount('send_responses')).toBe(0);
});

it('frees the chat once the server has been silent for too long', async () => {
  await renderConnection();
  await beReady();
  await greet();
  vi.useFakeTimers();
  try {
    ask('What does Alex do?');
    expect(getStoreValue(isSendingBlockedState)).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(SERVER_SILENCE_DELAY));
    expect(getStoreValue(isSendingBlockedState)).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});
