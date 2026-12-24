import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SERVER_SILENCE_DELAY } from 'src/constants';
import { postStart } from 'src/services/api';
import { isSendingBlockedState, isWaitingVisibleState } from 'src/store/answer';
import { isArrivalState } from 'src/store/arrival';
import { connectionState, isOpeningSlowState } from 'src/store/connection';
import { conversationIdState } from 'src/store/identity';
import { isReadOnlyState, showAllConversationsState } from 'src/store/urlFlags';

import { fakeSocket } from '../../../test/helpers/fakeSocket';
import {
  ask,
  beReady,
  greet,
  openGreetedConversation,
  sentTexts,
  serveConversation,
} from '../../../test/helpers/openedConversation';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store';
import { leaveConversation, openConversation } from './conversation';

vi.mock('src/services/api');

const connection = () => getStoreValue(connectionState);
const initPayloads = () => fakeSocket.emittedPayloads('send_init');

beforeEach(() => {
  resetStore();
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('openConversation', () => {
  it('connects with the ids of /api/start, and is open once the server has greeted the visitor', async () => {
    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));
    expect(fakeSocket.auth).toStrictEqual({ conversationId: 'conversation-1', userId: 'user-1' });
    // the server ignores what comes before `ready`
    expect(fakeSocket.emitted).toStrictEqual([]);

    await beReady();
    expect(initPayloads()).toStrictEqual([
      { conversationId: 'conversation-1', incognitoMode: false, language: 'en', userId: 'user-1' },
    ]);
    expect(connection()).toBe('opening');

    await greet();
    expect(connection()).toBe('open');
  });

  it('is open as soon as the server is ready in incognito mode, where it greets nobody', async () => {
    setStoreValue(isReadOnlyState, true);
    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));

    await beReady();

    expect(initPayloads()).toMatchObject([{ incognitoMode: true }]);
    expect(connection()).toBe('open');
  });

  it('asks for every conversation of the visitor when the address of the page says so', async () => {
    setStoreValue(showAllConversationsState, true);
    await openGreetedConversation(getStore());
    expect(vi.mocked(postStart).mock.lastCall?.[0]).toMatchObject({ allConversations: true });
  });

  it('is slow after a while, on each try, until it is open or fails', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const start = Promise.withResolvers<unknown>();
    vi.mocked(postStart).mockReturnValue(start.promise);
    const opening = openConversation(getStore());
    await act(() => vi.advanceTimersByTimeAsync(SERVER_SILENCE_DELAY - 1));
    // a question that waits changes nothing to it
    ask('What does Alex do?');
    expect(connection()).toBe('opening');
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(connection()).toBe('slow');
    start.reject(new Error('/api/start answered 500'));
    await act(() => opening);
    expect(connection()).toBe('failed');

    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));
    expect(connection()).toBe('opening');
    await act(() => vi.advanceTimersByTimeAsync(SERVER_SILENCE_DELAY));
    expect(connection()).toBe('slow');
    await beReady();
    await greet();
    expect(connection()).toBe('open');
  });

  it('was not slow when it opened at once, however long the conversation is then', async () => {
    vi.useFakeTimers();
    await openGreetedConversation(getStore());
    await act(() => vi.advanceTimersByTimeAsync(SERVER_SILENCE_DELAY));
    expect(getStoreValue(isOpeningSlowState)).toBe(false);
  });

  it('counts the time of each try from its own start', async () => {
    vi.useFakeTimers();
    vi.mocked(postStart).mockReturnValue(new Promise(() => undefined));
    void openConversation(getStore());
    await act(() => vi.advanceTimersByTimeAsync(SERVER_SILENCE_DELAY - 1));

    void openConversation(getStore());
    await act(() => vi.advanceTimersByTimeAsync(SERVER_SILENCE_DELAY - 1));
    expect(connection()).toBe('opening');
  });

  it('shows the page of a visitor who comes back as soon as it has their history, before the greeting', async () => {
    setStoreValue(conversationIdState, 'conversation-1');
    expect(getStoreValue(isArrivalState)).toBe(false);

    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));

    expect(connection()).toBe('opening');
    expect(getStoreValue(isArrivalState)).toBe(true);
  });

  it('keeps the question that waits when it fails: nothing is on its way until another try', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(postStart).mockRejectedValue(new Error('/api/start answered 500'));
    ask('What does Alex do?');
    expect(getStoreValue(isWaitingVisibleState)).toBe(true);

    await act(() => openConversation(getStore()));
    expect(getStoreValue(isWaitingVisibleState)).toBe(false);
    expect(getStoreValue(isSendingBlockedState)).toBe(true);

    await openGreetedConversation(getStore());
    expect(sentTexts()).toStrictEqual(['What does Alex do?']);
  });

  it('fails when /api/start fails, whatever the reason, then opens on the next try', async () => {
    const error = new Error('/api/start answered 403');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(postStart).mockRejectedValue(error);

    await act(() => openConversation(getStore()));

    expect(connection()).toBe('failed');
    expect(consoleError).toHaveBeenCalledExactlyOnceWith('open the conversation', error);
    expect(fakeSocket.connected).toBe(false);

    await openGreetedConversation(getStore());
    expect(connection()).toBe('open');
  });

  it('cancels the request, and says nothing of it, when the page goes before the answer', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(postStart).mockImplementation(
      (_params, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(signal.reason as Error);
          });
        }),
    );
    const opening = openConversation(getStore());

    leaveConversation();
    await opening;

    expect(consoleError).not.toHaveBeenCalled();
    expect(connection()).toBe('opening');
  });

  it('hears nothing more of a conversation that the page left', async () => {
    await openGreetedConversation(getStore());

    leaveConversation();

    expect(fakeSocket.connected).toBe(false);
    expect(
      ['blocked', 'disconnect', 'ready', 'send_responses', 'send_stream'].map((event) =>
        fakeSocket.listenerCount(event),
      ),
    ).toStrictEqual([0, 0, 0, 0, 0]);
  });
});
