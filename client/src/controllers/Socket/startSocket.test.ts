import type { Store } from 'jotai';

import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getStore, getStoreValue, resetStore } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.js';
import apiJs from '../../services/api.js';
import { EVENT_CHAT_START } from '../../services/event.js';
import { buttonsState } from '../../store/buttons.js';
import { conversationIdState, isChatLoaderVisibleState, isInputDisabledState, userIdState } from '../../store/chat.js';
import { inputTypeState } from '../../store/input.js';
import { messagesState } from '../../store/messages.js';
import startSocketJs from './startSocket.js';

interface StartParams {
  allConversations: boolean;
  conversationId: null | string;
  language: string;
  userId: null | string;
}

const api = apiJs as unknown as { postStart: (params: unknown, cancelToken?: unknown) => Promise<{ data: unknown }> };
const startSocket = startSocketJs as unknown as (
  store: Store,
  params: StartParams,
  cancelToken?: unknown,
) => Promise<unknown>;

const PARAMS: StartParams = { allConversations: false, conversationId: null, language: 'en', userId: null };
const DATE = '2026-12-07T10:00:00.000Z';

const START_DATA = {
  buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
  conversationId: 'conversation-1',
  input: { data: {}, type: INPUT_TYPE.DEFAULT },
  responses: [
    {
      content: { content: { text: 'Hi' }, type: USER_MESSAGE_TYPE.DEFAULT },
      date: DATE,
      id: 'q1_user_message',
      isUser: true,
      type: RESPONSE_TYPE.USER_MESSAGE,
    },
    { content: 'Hello', date: DATE, id: 'q1_response0', isUser: false, type: RESPONSE_TYPE.TEXT_RESPONSE },
  ],
  userId: 'user-1',
};

beforeEach(() => {
  resetStore();
});

describe('startSocket', () => {
  it('asks the API for the conversation, with the origin of the query string', async () => {
    window.history.replaceState(null, '', '/?o=linkedin');
    const postStart = vi.spyOn(api, 'postStart').mockResolvedValue({ data: START_DATA });

    await act(() => startSocket(getStore(), { ...PARAMS, conversationId: 'c0', userId: 'u0' }, 'cancel-token'));

    expect(postStart).toHaveBeenCalledWith(
      { allConversations: false, conversationId: 'c0', language: 'en', origin: 'linkedin', userId: 'u0' },
      'cancel-token',
    );
  });

  it('fills the store with the ids, the history, the buttons and the input, then resolves the data', async () => {
    vi.spyOn(api, 'postStart').mockResolvedValue({ data: START_DATA });
    const onStart = vi.fn();
    window.addEventListener(EVENT_CHAT_START, onStart);

    const data = await act(() => startSocket(getStore(), PARAMS));

    window.removeEventListener(EVENT_CHAT_START, onStart);
    expect(data).toStrictEqual(START_DATA);
    expect(getStoreValue(userIdState)).toBe('user-1');
    expect(getStoreValue(conversationIdState)).toBe('conversation-1');
    expect(getStoreValue(messagesState)).toStrictEqual([
      {
        content: START_DATA.responses[0]?.content,
        date: new Date(DATE),
        id: 'q1_user_message',
        isOwn: true,
        noScroll: false,
        type: RESPONSE_TYPE.USER_MESSAGE,
      },
      {
        content: 'Hello',
        date: new Date(DATE),
        id: 'q1_response0',
        isOwn: false,
        noScroll: false,
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ]);
    expect(getStoreValue(buttonsState)).toMatchObject([{ payload: 'skills' }]);
    expect(getStoreValue(inputTypeState)).toStrictEqual(START_DATA.input);
    expect(getStoreValue(isInputDisabledState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
    expect((onStart.mock.calls[0]?.[0] as CustomEvent).detail).toStrictEqual(START_DATA);
  });

  it('enables the input, hides the loader and rejects when the API fails', async () => {
    const error = new Error('Network Error');
    vi.spyOn(api, 'postStart').mockRejectedValue(error);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(startSocket(getStore(), PARAMS)).rejects.toBe(error);

    expect(consoleError).toHaveBeenCalledWith(error);
    expect(getStoreValue(isInputDisabledState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('rejects, with the chat freed, when the API answers without the ids', async () => {
    vi.spyOn(api, 'postStart').mockResolvedValue({ data: { responses: [] } });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(startSocket(getStore(), PARAMS)).rejects.toThrow('Invalid answer of /api/start');

    consoleError.mockRestore();
    expect(getStoreValue(userIdState)).toBeNull();
    expect(getStoreValue(isInputDisabledState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('never settles when the request is canceled, which only happens on unmount', async () => {
    vi.spyOn(api, 'postStart').mockRejectedValue(Object.assign(new Error('canceled'), { code: 'ERR_CANCELED' }));
    const consoleError = vi.spyOn(console, 'error');

    let settled = false;
    const markSettled = () => {
      settled = true;
    };
    void startSocket(getStore(), PARAMS).then(markSettled, markSettled);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(settled).toBe(false);
    expect(consoleError).not.toHaveBeenCalled();
  });
});
