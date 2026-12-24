import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { storedLlmText, storedText } from '../../../test/helpers/textMessages.ts';
import { answerState, streamingMessageIdState } from '../../store/chat.ts';
import { addMessageState, messagesState } from '../../store/messages.ts';
import { onSendStreamSocket } from './onSendStreamSocket.ts';

const stream = (messageId: string, content: string, isDone: boolean) => {
  act(() => {
    onSendStreamSocket(getStore(), { content, isDone, messageId });
  });
};

beforeEach(() => {
  resetStore();
  setStoreValue(messagesState, [storedLlmText('a', ''), storedLlmText('b', '')]);
});

describe('onSendStreamSocket', () => {
  it('replaces the text of the streamed message with the text received so far', () => {
    stream('b', 'Eden', false);
    stream('b', 'Eden works', false);

    expect(getStoreValue(messagesState)).toStrictEqual([storedLlmText('a', ''), storedLlmText('b', 'Eden works')]);
  });

  it.each(['pending', 'none'])('leaves the answer %s, even once the text is complete', (answer) => {
    setStoreValue(answerState, answer);
    stream('b', 'Eden works', true);
    expect(getStoreValue(answerState)).toBe(answer);
  });

  it('awaits again an answer given up as missing, not an older one', () => {
    setStoreValue(answerState, 'missing');
    stream('a', 'Eden', false);
    expect(getStoreValue(answerState)).toBe('missing');

    stream('b', 'Eden', false);
    expect(getStoreValue(answerState)).toBe('pending');
  });

  it('tells which text is being written, from its first visible character to its last one', () => {
    const streaming = () => getStoreValue(streamingMessageIdState);
    setStoreValue(answerState, 'pending');
    stream('b', ' ', false);
    expect(streaming()).toBeNull();
    stream('b', ' Eden', false);
    expect(streaming()).toBe('b');
    stream('b', ' Eden works', true);
    expect(streaming()).toBeNull();
  });

  it('no longer tells that a text is being written once a message follows it, or the server is silent', () => {
    const streaming = () => getStoreValue(streamingMessageIdState);
    setStoreValue(answerState, 'pending');
    stream('b', 'Eden', false);
    setStoreValue(answerState, 'missing');
    expect(streaming()).toBeNull();

    setStoreValue(answerState, 'pending');
    setStoreValue(addMessageState, storedLlmText('c', ''));
    expect(streaming()).toBeNull();
  });

  it('reports an invalid chunk, without touching the messages', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    act(() => {
      onSendStreamSocket(getStore(), { content: 'Eden', messageId: 'b' });
    });

    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
    expect(getStoreValue(messagesState)).toStrictEqual([storedLlmText('a', ''), storedLlmText('b', '')]);
  });

  it('ignores a stream for a message that is not a reply of the LLM', () => {
    const textMessage = storedText('t', 'Hello');
    setStoreValue(messagesState, [textMessage]);

    stream('t', 'Eden', false);

    expect(getStoreValue(messagesState)).toStrictEqual([textMessage]);
  });

  it('ignores a stream for a message the chat does not have', () => {
    stream('unknown', 'Lost text', false);
    expect(getStoreValue(messagesState)).toStrictEqual([storedLlmText('a', ''), storedLlmText('b', '')]);
  });
});
