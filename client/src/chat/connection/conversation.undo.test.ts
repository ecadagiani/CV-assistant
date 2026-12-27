import { createStore } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { answerState, streamingMessageIdState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { undoableConversationState } from 'src/store/conversation';
import { conversationIdState, userSecretState } from 'src/store/identity';
import { questionValueState } from 'src/store/input';
import { messagesState } from 'src/store/messages';

import { storedLlmText, storedText } from '../../../test/helpers/textMessages';
import { holdUndo, leaveConversation, restartConversation, undoRestart, undoTimeLeft } from './conversation';
import { joinConversation } from './joinConversation';
import { startConversation } from './startConversation';

vi.mock('./startConversation');
vi.mock('./joinConversation');

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(startConversation).mockResolvedValue({ conversationId: 'conversation-2', userSecret: 'secret-1' });
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('the time to undo a restart', () => {
  it.each([
    ['still be there', 4999, 'conversation-1'],
    ['be over', 5000, undefined],
  ])('should %s after %s ms', (_case, ms, expected) => {
    const store = createStore();
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);

    vi.advanceTimersByTime(ms);

    expect(store.get(undoableConversationState)?.id).toBe(expected);
  });

  it('should be told in ms', () => {
    const store = createStore();
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);

    vi.advanceTimersByTime(2000);

    expect(undoTimeLeft()).toBe(3000);
  });

  it('should stand still while the visitor holds it', () => {
    const store = createStore();
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);
    vi.advanceTimersByTime(2000);

    const releaseUndo = holdUndo();
    vi.advanceTimersByTime(60_000);

    expect(undoTimeLeft()).toBe(3000);
    releaseUndo();
  });

  it('should go on with what was left when the visitor lets it go', () => {
    const store = createStore();
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);
    vi.advanceTimersByTime(2000);
    const releaseUndo = holdUndo();
    vi.advanceTimersByTime(60_000);

    releaseUndo();
    vi.advanceTimersByTime(3000);

    expect(store.get(undoableConversationState)).toBeNull();
  });

  it('should stand still from the start when the visitor restarts while they hold it', () => {
    const store = createStore();
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    const releaseUndo = holdUndo();
    restartConversation(store);

    vi.advanceTimersByTime(60_000);

    expect(undoTimeLeft()).toBe(5000);
    releaseUndo();
  });

  it('should start again with each restart', () => {
    const store = createStore();
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);
    vi.advanceTimersByTime(4000);
    store.set(messagesState, [storedText('second-greeting', 'Hello')]);
    restartConversation(store);

    vi.advanceTimersByTime(4000);

    expect(store.get(undoableConversationState)?.messages).toStrictEqual([storedText('second-greeting', 'Hello')]);
  });
});

describe('undoRestart', () => {
  it('should give the page back as it was, with messages that nothing announces', () => {
    const store = createStore();
    store.set(userSecretState, 'secret-1');
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    store.set(questionValueState, { value: 'What did' });
    store.set(answerState, 'pending');
    restartConversation(store);

    undoRestart(store);

    expect(store.get(conversationIdState)).toBe('conversation-1');
    expect(store.get(messagesState)).toStrictEqual([{ ...storedText('greeting', 'Hello'), isPast: true }]);
    expect(store.get(questionValueState)).toStrictEqual({ value: 'What did' });
    expect(store.get(answerState)).toBe('pending');
  });

  it('should join the last conversation, which has had its greeting', () => {
    const store = createStore();
    store.set(userSecretState, 'secret-1');
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);

    undoRestart(store);

    expect(joinConversation).toHaveBeenCalledExactlyOnceWith(
      store,
      { conversationId: 'conversation-1', isGreeted: true, userSecret: 'secret-1' },
      expect.anything(),
    );
    expect(store.get(connectionPhaseState)).toBe('joining');
  });

  it('should no longer offer the undo', () => {
    const store = createStore();
    store.set(userSecretState, 'secret-1');
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);

    undoRestart(store);

    expect(store.get(undoableConversationState)).toBeNull();
  });

  it('should give back the conversation with messages when the visitor restarted twice', () => {
    const store = createStore();
    store.set(userSecretState, 'secret-1');
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);
    restartConversation(store);

    undoRestart(store);

    expect(store.get(conversationIdState)).toBe('conversation-1');
  });

  it('should no longer say that a text is being written, as its connection is closed', () => {
    const store = createStore();
    store.set(userSecretState, 'secret-1');
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedLlmText('a1', 'Alex')]);
    store.set(answerState, 'pending');
    store.set(streamingMessageIdState, 'a1');
    restartConversation(store);

    undoRestart(store);

    expect(store.get(streamingMessageIdState)).toBeNull();
  });

  it('should keep the new conversation when the time to undo is over', () => {
    const store = createStore();
    store.set(userSecretState, 'secret-1');
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    restartConversation(store);
    vi.advanceTimersByTime(5000);

    undoRestart(store);

    expect(store.get(messagesState)).toStrictEqual([]);
  });
});
