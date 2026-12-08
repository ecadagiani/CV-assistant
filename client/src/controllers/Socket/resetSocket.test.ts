import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE } from '../../constants/index.ts';
import { EVENT_CHAT_RESET } from '../../services/event.ts';
import { buttonsState } from '../../store/buttons.ts';
import { conversationIdState, incognitoState, showAllConversationsState, userIdState } from '../../store/chat.ts';
import { inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import resetSocket from './resetSocket.ts';
import startSocketModule from './startSocket.ts';

vi.mock('./startSocket.ts', () => ({ default: vi.fn() }));

const startSocket = vi.mocked(startSocketModule);

beforeEach(() => {
  resetStore();
  setStoreValue(userIdState, 'user-1');
  setStoreValue(conversationIdState, 'conversation-1');
  setStoreValue(showAllConversationsState, true);
  setStoreValue(messagesState, [{ content: 'Hello', id: 'm1', type: RESPONSE_TYPE.TEXT_RESPONSE }]);
  setStoreValue(buttonsState, [{ id: 'button-1', payload: 'skills', text: 'Skills' }]);
  setStoreValue(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
});

describe('resetSocket', () => {
  it('empties the conversation and keeps the user', () => {
    startSocket.mockReturnValue(new Promise(() => undefined));
    const onReset = vi.fn();
    window.addEventListener(EVENT_CHAT_RESET, onReset);

    act(() => {
      resetSocket(getStore());
    });

    window.removeEventListener(EVENT_CHAT_RESET, onReset);
    expect(onReset).toHaveBeenCalledOnce();
    expect(getStoreValue(conversationIdState)).toBeNull();
    expect(getStoreValue(messagesState)).toStrictEqual([]);
    expect(getStoreValue(buttonsState)).toStrictEqual([]);
    expect(getStoreValue(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
    expect(getStoreValue(userIdState)).toBe('user-1');
  });

  it('starts a new conversation for the same user, then initializes it on the socket', async () => {
    startSocket.mockResolvedValue({ conversationId: 'conversation-2', responses: [], userId: 'user-1' });
    setStoreValue(incognitoState, true);

    act(() => {
      resetSocket(getStore());
    });

    expect(startSocket).toHaveBeenCalledWith(getStore(), {
      allConversations: true,
      conversationId: null,
      language: 'en',
      userId: 'user-1',
    });
    await waitFor(() => {
      expect(fakeSocket.emittedPayloads('send_init')).toStrictEqual([
        { conversationId: 'conversation-2', incognitoMode: true, language: 'en', userId: 'user-1' },
      ]);
    });
  });

  it('logs the error when the new conversation cannot start', async () => {
    const error = new Error('Network Error');
    startSocket.mockRejectedValue(error);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    act(() => {
      resetSocket(getStore());
    });

    await waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('reset socket', error);
    });
    expect(fakeSocket.emittedPayloads('send_init')).toStrictEqual([]);
  });
});
