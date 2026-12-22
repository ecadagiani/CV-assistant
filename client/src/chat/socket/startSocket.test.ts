import { act } from '@testing-library/react';
import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getStore, getStoreValue, resetStore } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import apiClient from '../../services/api.ts';
import { buttonsState } from '../../store/buttons.ts';
import { conversationIdState, isAnswerPendingState, isChatLoaderVisibleState, userIdState } from '../../store/chat.ts';
import { connectionState } from '../../store/connection.ts';
import { headlineState } from '../../store/headline.ts';
import { contactInputValueState, inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import startSocket from './startSocket.ts';

/** The start request, faked with the only field of the HTTP response that the client reads. */
const api = apiClient as unknown as {
  postStart: (params: unknown, cancelToken?: unknown) => Promise<{ data: unknown }>;
};
const PARAMS = { allConversations: false, conversationId: null, language: 'en', userId: null };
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

    const cancelToken = axios.CancelToken.source().token;

    await act(() => startSocket(getStore(), { ...PARAMS, conversationId: 'c0', userId: 'u0' }, cancelToken));

    expect(postStart).toHaveBeenCalledWith(
      { allConversations: false, conversationId: 'c0', language: 'en', origin: 'linkedin', userId: 'u0' },
      cancelToken,
    );
  });

  it('fills the store with the ids, the history, the buttons and the input, then resolves the data', async () => {
    vi.spyOn(api, 'postStart').mockResolvedValue({ data: START_DATA });

    const data = await act(() => startSocket(getStore(), PARAMS));

    expect(data).toStrictEqual(START_DATA);
    expect(getStoreValue(userIdState)).toBe('user-1');
    expect(getStoreValue(conversationIdState)).toBe('conversation-1');
    expect(getStoreValue(messagesState)).toStrictEqual([
      {
        content: START_DATA.responses[0]?.content,
        date: new Date(DATE),
        id: 'q1_user_message',
        isOwn: true,
        isPast: true,
        noScroll: false,
        type: RESPONSE_TYPE.USER_MESSAGE,
      },
      {
        content: 'Hello',
        date: new Date(DATE),
        id: 'q1_response0',
        isOwn: false,
        isPast: true,
        noScroll: false,
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ]);
    expect(getStoreValue(buttonsState)).toMatchObject([{ payload: 'skills' }]);
    expect(getStoreValue(inputTypeState)).toStrictEqual(START_DATA.input);
    expect(getStoreValue(isAnswerPendingState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('keeps the lines under the name, and forgets them when the server has none', async () => {
    const headline = { en: 'Fictional developer', fr: 'Développeur fictif' };
    vi.spyOn(api, 'postStart').mockResolvedValueOnce({ data: { ...START_DATA, headline } });
    await act(() => startSocket(getStore(), PARAMS));
    expect(getStoreValue(headlineState)).toStrictEqual(headline);

    vi.spyOn(api, 'postStart').mockResolvedValue({ data: START_DATA });
    await act(() => startSocket(getStore(), PARAMS));
    expect(getStoreValue(headlineState)).toBeNull();
  });

  it('opens the contact form with the fields the server knows', async () => {
    const input = { data: { name: 'Sam' }, type: INPUT_TYPE.CONTACT_SIMPLE };
    vi.spyOn(api, 'postStart').mockResolvedValue({ data: { ...START_DATA, input } });

    await act(() => startSocket(getStore(), PARAMS));

    expect(getStoreValue(inputTypeState)).toStrictEqual(input);
    expect(getStoreValue(contactInputValueState)).toStrictEqual({ body: '', email: '', name: 'Sam' });
  });

  it('enables the input, hides the loader and rejects when the API fails', async () => {
    const error = new Error('Network Error');
    vi.spyOn(api, 'postStart').mockRejectedValue(error);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(startSocket(getStore(), PARAMS)).rejects.toBe(error);

    expect(consoleError).toHaveBeenCalledWith(error);
    expect(getStoreValue(connectionState)).toBe('failed');
    expect(getStoreValue(isAnswerPendingState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('rejects, with the chat freed, when the API answers without the ids', async () => {
    vi.spyOn(api, 'postStart').mockResolvedValue({ data: { responses: [] } });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(startSocket(getStore(), PARAMS)).rejects.toThrow('Invalid answer of /api/start');

    consoleError.mockRestore();
    expect(getStoreValue(userIdState)).toBeNull();
    expect(getStoreValue(isAnswerPendingState)).toBe(false);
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
    expect(getStoreValue(connectionState)).toBe('opening');
    expect(consoleError).not.toHaveBeenCalled();
  });
});
