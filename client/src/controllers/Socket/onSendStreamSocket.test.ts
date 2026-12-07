import { act } from '@testing-library/react';
import { getRecoil } from 'recoil-nexus';
import { beforeEach, describe, expect, it } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../../constants/index.js';
import { isInputDisabledState } from '../../store/chat.js';
import { messagesState } from '../../store/messages.js';
import onSendStreamSocketJs from './onSendStreamSocket.js';

const onSendStreamSocket = onSendStreamSocketJs;

const llmMessage = (id: string, text: string) => ({
  content: { isVerified: false, text },
  date: new Date('2026-12-07T10:00:00.000Z'),
  id,
  isOwn: false,
  noScroll: false,
  type: RESPONSE_TYPE.LLM_RESPONSE,
});

const stream = (messageId: string, content: string, isDone: boolean) =>
  act(() => onSendStreamSocket({ content, isDone, messageId }));

beforeEach(() => {
  renderWithStore();
  setStoreValue(messagesState, [llmMessage('a', ''), llmMessage('b', '')]);
});

describe('onSendStreamSocket', () => {
  it('replaces the text of the streamed message with the text received so far', async () => {
    await stream('b', 'Eden', false);
    await stream('b', 'Eden works', false);

    expect(getRecoil(messagesState)).toStrictEqual([llmMessage('a', ''), llmMessage('b', 'Eden works')]);
  });

  it('disables the input until the stream is done', async () => {
    await stream('b', 'Eden', false);
    expect(getRecoil(isInputDisabledState)).toBe(true);

    await stream('b', 'Eden works', true);
    expect(getRecoil(isInputDisabledState)).toBe(false);
  });

  it('ignores a stream for a message the chat does not have', async () => {
    await stream('unknown', 'Lost text', false);
    expect(getRecoil(messagesState)).toStrictEqual([llmMessage('a', ''), llmMessage('b', '')]);
  });
});
