import { createStore } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { socket } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { messagesState, waitingMessageState } from 'src/store/messages';
import { isReadOnlyState } from 'src/store/urlFlags';

import { serverText, storedLlmText, storedQuestion, storedText } from '../../../test/helpers/textMessages';
import { joinConversation } from './joinConversation';
import { recoverAnswer } from './recoverAnswer';

vi.mock('./recoverAnswer');

const NEW_CONVERSATION = { conversationId: 'conversation-1', isGreeted: false, userSecret: 'secret-1' };
const GREETED_CONVERSATION = { ...NEW_CONVERSATION, isGreeted: true };

const HANDLERS = {
  onGreetingLost: () => Promise.resolve(),
  onRestart: () => undefined,
  signal: new AbortController().signal,
};

const WAITING_MESSAGE = storedQuestion('waiting', 'Hello');

// the real socket, which reaches no server: a test plays an event with the listener that the code registered
beforeEach(() => {
  vi.spyOn(socket, 'connect').mockReturnValue(socket);
  vi.spyOn(socket, 'emit').mockReturnValue(socket);
});

afterEach(() => {
  socket.off();
});

describe('joinConversation, until the greeting', () => {
  it('should connect with the conversation and the secret of the visitor', () => {
    const connect = vi.spyOn(socket, 'connect').mockReturnValue(socket);

    joinConversation(createStore(), NEW_CONVERSATION, HANDLERS);

    expect(connect).toHaveBeenCalledOnce();
    expect(socket.auth).toStrictEqual({ conversationId: 'conversation-1', userSecret: 'secret-1' });
  });

  it('should ask for the greeting when the server is ready', () => {
    const emit = vi.spyOn(socket, 'emit').mockReturnValue(socket);
    joinConversation(createStore(), NEW_CONVERSATION, HANDLERS);

    socket.listeners('ready')[0]?.({});

    expect(emit).toHaveBeenCalledExactlyOnceWith('send_init', { language: 'en' });
  });

  it('should open when the greeting comes', async () => {
    const store = createStore();
    joinConversation(store, NEW_CONVERSATION, HANDLERS);
    socket.listeners('ready')[0]?.({});

    socket.listeners('send_responses')[0]?.({ responses: [serverText('greeting', 'Hello')] });

    await expect.poll(() => store.get(connectionPhaseState)).toBe('open');
  });

  it('should send the message that waits after the greeting', async () => {
    const emit = vi.spyOn(socket, 'emit').mockReturnValue(socket);
    const store = createStore();
    store.set(waitingMessageState, WAITING_MESSAGE);
    joinConversation(store, NEW_CONVERSATION, HANDLERS);
    socket.listeners('ready')[0]?.({});

    socket.listeners('send_responses')[0]?.({ responses: [serverText('greeting', 'Hello')] });

    await expect.poll(() => emit.mock.lastCall).toStrictEqual(['send_userMessage', WAITING_MESSAGE.content]);
    expect(store.get(messagesState)).toStrictEqual([storedText('greeting', 'Hello'), WAITING_MESSAGE]);
  });

  it('should go on with the conversation when the connection comes back after the greeting', async () => {
    const onGreetingLost = vi.fn<() => Promise<void>>();
    const store = createStore();
    joinConversation(store, NEW_CONVERSATION, { ...HANDLERS, onGreetingLost });
    socket.listeners('ready')[0]?.({});
    socket.listeners('send_responses')[0]?.({ responses: [serverText('greeting', 'Hello')] });
    await vi.waitUntil(() => store.get(connectionPhaseState) === 'open');
    socket.listeners('disconnect')[0]?.('transport close');

    socket.listeners('ready')[0]?.({});

    expect(store.get(connectionPhaseState)).toBe('open');
    expect(onGreetingLost).not.toHaveBeenCalled();
  });

  it('should open the conversation again when the connection is lost before the greeting', () => {
    const store = createStore();
    const onGreetingLost = vi.fn<() => Promise<void>>();
    joinConversation(store, NEW_CONVERSATION, { ...HANDLERS, onGreetingLost });
    socket.listeners('ready')[0]?.({});

    socket.listeners('ready')[0]?.({});

    expect(onGreetingLost).toHaveBeenCalledExactlyOnceWith(store);
  });

  it('should open without a greeting when the conversation is read-only', () => {
    const emit = vi.spyOn(socket, 'emit').mockReturnValue(socket);
    const store = createStore();
    store.set(isReadOnlyState, true);
    joinConversation(store, NEW_CONVERSATION, HANDLERS);

    socket.listeners('ready')[0]?.({});

    expect(store.get(connectionPhaseState)).toBe('open');
    expect(emit).not.toHaveBeenCalled();
  });

  it('should open without another greeting when the visitor comes back to a greeted conversation', () => {
    const emit = vi.spyOn(socket, 'emit').mockReturnValue(socket);
    const store = createStore();
    joinConversation(store, GREETED_CONVERSATION, HANDLERS);

    socket.listeners('ready')[0]?.({});

    expect(store.get(connectionPhaseState)).toBe('open');
    expect(emit).not.toHaveBeenCalled();
  });
});

describe('joinConversation, for the answers', () => {
  it('should look for the awaited answer when the connection is back', () => {
    const store = createStore();
    store.set(answerState, 'pending');
    joinConversation(store, GREETED_CONVERSATION, HANDLERS);

    socket.listeners('ready')[0]?.({});

    expect(recoverAnswer).toHaveBeenCalledOnce();
  });

  it('should look for no answer when the only question is the one that waited for the connection', () => {
    const store = createStore();
    store.set(waitingMessageState, WAITING_MESSAGE);
    joinConversation(store, GREETED_CONVERSATION, HANDLERS);

    socket.listeners('ready')[0]?.({});

    expect(recoverAnswer).not.toHaveBeenCalled();
    expect(store.get(answerState)).toBe('pending');
  });

  it('should not look for an answer when the server says that it is on its way', async () => {
    const store = createStore();
    store.set(answerState, 'pending');
    joinConversation(store, GREETED_CONVERSATION, HANDLERS);

    socket.listeners('send_responses')[0]?.({ keepWaiting: true, responses: [serverText('wait', 'I am thinking')] });

    await expect.poll(() => store.get(messagesState)).toStrictEqual([storedText('wait', 'I am thinking')]);
    expect(recoverAnswer).not.toHaveBeenCalled();
  });

  it('should free the chat when the answer is not usable', () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const store = createStore();
    store.set(answerState, 'pending');
    joinConversation(store, GREETED_CONVERSATION, HANDLERS);

    socket.listeners('send_responses')[0]?.({ responses: 'none' });

    expect(store.get(answerState)).toBe('none');
  });

  it('should show a text while the LLM writes it', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', '')]);
    joinConversation(store, GREETED_CONVERSATION, HANDLERS);

    socket.listeners('send_stream')[0]?.({ content: 'Alex', isDone: false, messageId: 'a1' });

    expect(store.get(messagesState)).toStrictEqual([storedLlmText('a1', 'Alex')]);
  });

  it('should skip a piece of text when it is not usable', () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', 'Alex')]);
    joinConversation(store, GREETED_CONVERSATION, HANDLERS);

    socket.listeners('send_stream')[0]?.({ content: 3, isDone: false, messageId: 'a1' });

    expect(store.get(messagesState)).toStrictEqual([storedLlmText('a1', 'Alex')]);
  });
});
