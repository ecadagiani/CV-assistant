import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../../constants/index.ts';
import { isInputDisabledState } from '../../store/chat.ts';
import { messagesState } from '../../store/messages.ts';
import onSendStreamSocket from './onSendStreamSocket.ts';

const llmMessage = (id: string, text: string) => ({
  content: { isVerified: false, text },
  date: new Date('2026-12-07T10:00:00.000Z'),
  id,
  isOwn: false,
  noScroll: false,
  type: RESPONSE_TYPE.LLM_RESPONSE,
});

const stream = (messageId: string, content: string, isDone: boolean) => {
  act(() => {
    onSendStreamSocket(getStore(), { content, isDone, messageId });
  });
};

beforeEach(() => {
  resetStore();
  setStoreValue(messagesState, [llmMessage('a', ''), llmMessage('b', '')]);
});

describe('onSendStreamSocket', () => {
  it('replaces the text of the streamed message with the text received so far', () => {
    stream('b', 'Eden', false);
    stream('b', 'Eden works', false);

    expect(getStoreValue(messagesState)).toStrictEqual([llmMessage('a', ''), llmMessage('b', 'Eden works')]);
  });

  it('disables the input until the stream is done', () => {
    stream('b', 'Eden', false);
    expect(getStoreValue(isInputDisabledState)).toBe(true);

    stream('b', 'Eden works', true);
    expect(getStoreValue(isInputDisabledState)).toBe(false);
  });

  it('reports an invalid chunk and frees the input, without touching the messages', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setStoreValue(isInputDisabledState, true);

    act(() => {
      onSendStreamSocket(getStore(), { content: 'Eden', messageId: 'b' });
    });

    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
    expect(getStoreValue(isInputDisabledState)).toBe(false);
    expect(getStoreValue(messagesState)).toStrictEqual([llmMessage('a', ''), llmMessage('b', '')]);
  });

  it('ignores a stream for a message that is not a reply of the LLM', () => {
    const textMessage = { ...llmMessage('t', ''), content: 'Hello', type: RESPONSE_TYPE.TEXT_RESPONSE };
    setStoreValue(messagesState, [textMessage]);

    stream('t', 'Eden', false);

    expect(getStoreValue(messagesState)).toStrictEqual([textMessage]);
  });

  it('ignores a stream for a message the chat does not have', () => {
    stream('unknown', 'Lost text', false);
    expect(getStoreValue(messagesState)).toStrictEqual([llmMessage('a', ''), llmMessage('b', '')]);
  });
});
