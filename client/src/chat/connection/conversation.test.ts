import { createStore } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { answerState } from 'src/store/answer';
import { connectionPhaseState, connectionState } from 'src/store/connection';
import { conversationIdState, userSecretState } from 'src/store/identity';
import { messagesState } from 'src/store/messages';

import { storedText } from '../../../test/helpers/textMessages';
import { giveUpOnAnswer, leaveConversation, openConversation, restartConversation } from './conversation';
import { joinConversation } from './joinConversation';
import { recoverAnswer } from './recoverAnswer';
import { startConversation } from './startConversation';

vi.mock('./startConversation');
vi.mock('./joinConversation');
vi.mock('./recoverAnswer');

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(startConversation).mockResolvedValue({ conversationId: 'conversation-2', userSecret: 'secret-1' });
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('openConversation', () => {
  it('should join the conversation that the server gives', async () => {
    const store = createStore();

    await openConversation(store);

    expect(joinConversation).toHaveBeenCalledExactlyOnceWith(
      store,
      { conversationId: 'conversation-2', isGreeted: false, userSecret: 'secret-1' },
      expect.anything(),
    );
    expect(store.get(connectionPhaseState)).toBe('joining');
  });

  it('should fail, and report why, when the server gives none', async () => {
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();
    vi.mocked(startConversation).mockRejectedValue(new Error('/api/start answered 500'));
    const store = createStore();

    await openConversation(store);

    expect(store.get(connectionPhaseState)).toBe('failed');
    expect(consoleError).toHaveBeenCalledExactlyOnceWith('open the conversation', new Error('/api/start answered 500'));
  });

  it('should report nothing when the visitor leaves before the server answers', async () => {
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();
    vi.mocked(startConversation).mockRejectedValue(new Error('This operation was aborted'));
    const store = createStore();

    const opening = openConversation(store);
    leaveConversation();
    await opening;

    expect(consoleError).not.toHaveBeenCalled();
    expect(store.get(connectionPhaseState)).toBe('starting');
  });

  it.each([
    ['opening', 7999],
    ['slow', 8000],
  ])('should be %s when the server has not answered after %s ms', (expected, ms) => {
    vi.mocked(startConversation).mockReturnValue(new Promise(() => undefined));
    const store = createStore();
    void openConversation(store);

    vi.advanceTimersByTime(ms);

    expect(store.get(connectionState)).toBe(expected);
  });

  it('should no longer be slow when the visitor tries again', () => {
    vi.mocked(startConversation).mockReturnValue(new Promise(() => undefined));
    const store = createStore();
    void openConversation(store);
    vi.advanceTimersByTime(8000);

    void openConversation(store);

    expect(store.get(connectionState)).toBe('opening');
  });

  it('should count from the last try when the visitor tries again', () => {
    vi.mocked(startConversation).mockReturnValue(new Promise(() => undefined));
    const store = createStore();
    void openConversation(store);
    vi.advanceTimersByTime(7999);
    void openConversation(store);

    vi.advanceTimersByTime(7999);

    expect(store.get(connectionState)).toBe('opening');
  });
});

describe('leaveConversation', () => {
  it('should end the connection of the conversation', async () => {
    await openConversation(createStore());

    leaveConversation();

    expect(vi.mocked(joinConversation).mock.lastCall?.[2].signal.aborted).toBe(true);
  });
});

describe('restartConversation', () => {
  it('should empty the page and open another conversation of the same visitor', () => {
    const store = createStore();
    store.set(userSecretState, 'secret-1');
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    store.set(answerState, 'pending');

    restartConversation(store);

    expect(store.get(messagesState)).toStrictEqual([]);
    expect(store.get(answerState)).toBe('none');
    expect(store.get(conversationIdState)).toBeNull();
    expect(store.get(userSecretState)).toBe('secret-1');
    expect(startConversation).toHaveBeenCalledOnce();
  });

  it('should go back to starting when the visitor restarts an open conversation', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');

    restartConversation(store);

    expect(store.get(connectionPhaseState)).toBe('starting');
  });

  it('should end the connection of the last conversation', async () => {
    const store = createStore();
    await openConversation(store);

    restartConversation(store);

    expect(vi.mocked(joinConversation).mock.lastCall?.[2].signal.aborted).toBe(true);
  });
});

describe('giveUpOnAnswer', () => {
  it('should give the answer up when a last look does not find it', async () => {
    const store = createStore();
    store.set(answerState, 'pending');

    await giveUpOnAnswer(store, new AbortController().signal);

    expect(recoverAnswer).toHaveBeenCalledOnce();
    expect(store.get(answerState)).toBe('missing');
  });

  it.each([
    ['pending', 1999],
    ['missing', 2000],
  ])('should leave the answer %s when the last look has lasted %s ms', async (expected, ms) => {
    vi.mocked(recoverAnswer).mockReturnValueOnce(new Promise(() => undefined));
    const store = createStore();
    store.set(answerState, 'pending');
    void giveUpOnAnswer(store, new AbortController().signal);

    await vi.advanceTimersByTimeAsync(ms);

    expect(store.get(answerState)).toBe(expected);
  });

  it('should keep the answer when the last look finds it', async () => {
    const store = createStore();
    store.set(answerState, 'pending');
    vi.mocked(recoverAnswer).mockImplementationOnce(() => {
      store.set(answerState, 'none'); // the answer is on the page: nothing more to wait for
      return Promise.resolve();
    });

    await giveUpOnAnswer(store, new AbortController().signal);

    expect(store.get(answerState)).toBe('none');
  });

  it('should go on waiting when the server speaks during the last look', async () => {
    const store = createStore();
    store.set(answerState, 'pending');
    const wait = new AbortController();

    const isOver = giveUpOnAnswer(store, wait.signal);
    wait.abort();
    await isOver;

    expect(store.get(answerState)).toBe('pending');
  });
});
