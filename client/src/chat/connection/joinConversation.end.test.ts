import { createStore } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { socket } from 'src/services/socket';
import { answerState, streamingMessageIdState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { messagesState } from 'src/store/messages';

import { storedLlmText } from '../../../test/helpers/textMessages';
import { joinConversation } from './joinConversation';

const CONVERSATION = { conversationId: 'conversation-1', isGreeted: true, userSecret: 'secret-1' };

const HANDLERS = {
  onGreetingLost: () => Promise.resolve(),
  onRestart: () => undefined,
  signal: new AbortController().signal,
};

// the real socket, which reaches no server: a test plays an event with the listener that the code registered
beforeEach(() => {
  vi.spyOn(socket, 'connect').mockReturnValue(socket);
});

afterEach(() => {
  socket.off();
  vi.useRealTimers();
});

describe('joinConversation, when the connection ends', () => {
  it.each([
    ['lost', 'the network cuts it', 'transport close'],
    ['failed', 'the server closes it', 'io server disconnect'],
  ] as const)('should be %s when %s', (expected, _case, reason) => {
    const store = createStore();
    joinConversation(store, CONVERSATION, HANDLERS);

    socket.listeners('disconnect')[0]?.(reason);

    expect(store.get(connectionPhaseState)).toBe(expected);
  });

  it('should be lost when the server closes it for a while', () => {
    const store = createStore();
    joinConversation(store, CONVERSATION, HANDLERS);
    socket.listeners('blocked')[0]?.({ 'retry-ms': 3000 });

    socket.listeners('disconnect')[0]?.('io server disconnect');

    expect(store.get(connectionPhaseState)).toBe('lost');
  });

  it('should connect again when the delay of the server is over', () => {
    vi.useFakeTimers();
    const connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);
    joinConversation(createStore(), CONVERSATION, HANDLERS);
    socket.listeners('blocked')[0]?.({ 'retry-ms': 3000 });

    vi.advanceTimersByTime(3000);

    expect(connect).toHaveBeenCalledTimes(2);
  });

  it('should not connect again before the delay of the server', () => {
    vi.useFakeTimers();
    const connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);
    joinConversation(createStore(), CONVERSATION, HANDLERS);
    socket.listeners('blocked')[0]?.({ 'retry-ms': 3000 });

    vi.advanceTimersByTime(2999);

    expect(connect).toHaveBeenCalledOnce();
  });

  it('should be failed when the server closes it again after the delay', () => {
    vi.useFakeTimers();
    const store = createStore();
    joinConversation(store, CONVERSATION, HANDLERS);
    socket.listeners('blocked')[0]?.({ 'retry-ms': 3000 });
    vi.advanceTimersByTime(3000);

    socket.listeners('disconnect')[0]?.('io server disconnect');

    expect(store.get(connectionPhaseState)).toBe('failed');
  });

  it('should no longer say that a text is being written', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', 'Alex')]);
    store.set(answerState, 'pending');
    store.set(streamingMessageIdState, 'a1');
    joinConversation(store, CONVERSATION, HANDLERS);

    socket.listeners('disconnect')[0]?.('transport close');

    expect(store.get(streamingMessageIdState)).toBeNull();
  });
});

describe('joinConversation, when the visitor leaves', () => {
  it('should close the connection and hear nothing more of it', () => {
    const disconnect = vi.spyOn(socket, 'disconnect').mockReturnValue(socket);
    const visit = new AbortController();
    joinConversation(createStore(), CONVERSATION, { ...HANDLERS, signal: visit.signal });

    visit.abort();

    expect(disconnect).toHaveBeenCalledOnce();
    expect(socket.hasListeners('send_responses')).toBe(false);
  });

  it('should not connect again when the server had blocked the visitor', () => {
    vi.useFakeTimers();
    const connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);
    const visit = new AbortController();
    joinConversation(createStore(), CONVERSATION, { ...HANDLERS, signal: visit.signal });
    socket.listeners('blocked')[0]?.({ 'retry-ms': 3000 });

    visit.abort();
    vi.advanceTimersByTime(3000);

    expect(connect).toHaveBeenCalledOnce();
  });
});
